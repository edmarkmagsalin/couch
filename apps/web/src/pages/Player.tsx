import { Button, cn, Dropzone, Input, useFileDrop } from '@couch/ui';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import '@videojs/react/video/skin.css';
import { Captions, FolderOpen, History, Link, LoaderCircle, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { readAllEmbeddedSubtitles, stageLabel, trackLabels } from '../player/embedded-subtitles';
import { createFfmpegEngine } from '../player/ffmpeg-engine';
import {
  forgetLast, readLast, sameVideo, saveLast, type LastVideo, type Subtitles, type VideoHandle,
} from '../player/last-video';
import { pickFiles, VIDEO_ACCEPT } from '../player/local-video';
import { findSubtitles } from '../player/nearby-subtitles';
import { readSubtitles, shiftSubtitles, SUBTITLE_ACCEPT } from '../player/subtitles';
import { linkFromQuery, parseVideoLink, setQueryLink, type Source } from '../player/video-link';
import { VideoOptions } from '../player/VideoOptions';
import { restoreVolume, saveVolume } from '../player/volume';

type PickerWindow = { showOpenFilePicker?: () => Promise<VideoHandle[]> };
type HandleItem = { getAsFileSystemHandle?: () => Promise<VideoHandle | null> };

// The browser's captions expect short codes, and files may hold anything.
function languageTag(code?: string) {
  if (!code || code === 'und') return;
  try {
    return new Intl.Locale(code).language;
  } catch {
    return;
  }
}

// What a saved video is matched on: a blob address changes on every load.
const identity = ({ name, url, kind, file }: Source) => ({ name, url: kind === 'LINK' ? url : undefined, file });

export function Player() {
  const [linked] = useState(() => linkFromQuery(globalThis.location?.search));
  const [video, setVideo] = useState<Source | null>(linked && 'video' in linked ? linked.video : null);
  const [error, setError] = useState(linked && 'error' in linked ? linked.error : '');
  const [note, setNote] = useState('');
  const [subtitles, setSubtitles] = useState<Subtitles | null>(null);
  // One address for each subtitle track, with the timing applied.
  const [sources, setSources] = useState<string[]>([]);
  // What is being done with the subtitles inside the video, while it is.
  const [reading, setReading] = useState('');
  // Turned on from the player's own menu.
  const [loop, setLoop] = useState(false);
  const extraction = useRef<AbortController>(null);
  const element = useRef<HTMLVideoElement>(null);
  const subtitleInput = useRef<HTMLInputElement>(null);
  // Changes with the video, so a slow subtitle read can't land on the next one.
  const videoId = useRef(0);
  const search = useRef<AbortController>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const last = useRef<LastVideo | null>(null);
  // Restored subtitles keep their timing, so none are looked for.
  const restored = useRef(false);
  // Nothing is saved over the last video before it has been read.
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<LastVideo | null>(null);
  // Muted only to be allowed to autoplay, so it isn't remembered.
  const forcedMute = useRef(false);
  // The link already played, so seeking or buffering doesn't start it again.
  const started = useRef('');
  const [badgeSlot, setBadgeSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setBadgeSlot(document.getElementById('header-badge')), []);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [optionsSlot, setOptionsSlot] = useState<HTMLDivElement | null>(null);

  function stopReading() {
    extraction.current?.abort();
    setReading('');
  }

  async function readEmbedded(file: File) {
    extraction.current?.abort();
    const controller = new AbortController();
    extraction.current = controller;
    const { signal } = controller;
    setReading(stageLabel('loading'));
    try {
      const result = await readAllEmbeddedSubtitles(file, {
        signal,
        createEngine: createFfmpegEngine,
        onStage: (stage, found) => !signal.aborted && setReading(stageLabel(stage, found)),
      });
      if (signal.aborted) return;
      if (result.status === 'loaded') {
        setError('');
        const labels = trackLabels(result.subtitles.map(({ track }) => track));
        setSubtitles({
          tracks: result.subtitles.map(({ track, vtt }, at) => ({ label: labels[at]!, language: track.language, vtt })),
          offset: 0,
          shown: result.subtitles.findIndex(({ track }) => track.index === result.index),
        });
        setNote(labels.length > 1
          ? 'Embedded subtitles loaded. Pick a language in the video’s settings menu.'
          : 'Embedded subtitles loaded. Turn captions on or off in the video controls.');
      } else {
        setNote(result.status === 'none'
          ? 'No subtitles were found inside this video.'
          : 'This video’s subtitles are images, which can’t be shown. Add an SRT or VTT file instead.');
      }
    } catch {
      if (!signal.aborted) setError('The embedded subtitles couldn’t be read. Add an SRT or VTT file instead.');
    }
    if (!signal.aborted) {
      setReading('');
    }
  }

  // Stops ffmpeg when the page is left.
  useEffect(() => () => extraction.current?.abort(), []);

  async function addSubtitles(file: File) {
    const id = videoId.current;
    const vtt = await readSubtitles(file).catch(() => null);
    if (id !== videoId.current) return;
    if (!vtt) {
      setNote('');
      return setError('Choose an SRT or VTT subtitle file with timed lines.');
    }
    // A chosen file wins over one still being looked for.
    search.current?.abort();
    stopReading();
    setError('');
    setNote('Subtitles loaded. Turn captions on or off in the video controls.');
    setSubtitles({ tracks: [{ label: 'Subtitles', vtt }], offset: 0, shown: 0 });
  }

  const shift = (by: number) => setSubtitles((current) => current && { ...current, offset: current.offset + by });

  function show(next: Source) {
    setQueryLink(next.kind === 'LINK' ? next.url : undefined);
    stopReading();
    videoId.current++;
    started.current = '';
    const same = sameVideo(last.current, identity(next));
    const saved = same ? last.current!.subtitles : null;
    setLoop(same && last.current!.loop === true);
    restored.current = saved !== null;
    setSubtitles(saved);
    setPending(null);
    setError('');
    setNote('');
    forcedMute.current = false;
    setVideo(next);
  }

  function openVideo(file: File, handle?: VideoHandle) {
    const details = { size: file.size, modified: file.lastModified, handle };
    show({ url: URL.createObjectURL(file), name: file.name, kind: 'LOCAL', file: details });
    // Saved subtitles come back instead.
    if (/\.mkv$/i.test(file.name) && !restored.current) void readEmbedded(file);
  }

  async function open(files: File[], items: DataTransferItem[] = []) {
    const picked = pickFiles(files);
    if (!picked) return;
    // A wrong file leaves the current video playing.
    const problem = 'error' in picked ? picked.error
      : !picked.video && !video ? 'Load a video before adding its subtitles.' : '';
    if (problem || 'error' in picked) {
      setNote('');
      return setError(problem);
    }
    if (picked.video) {
      // Must be asked for during the drop itself, before anything is awaited.
      const item = items[files.indexOf(picked.video)] as unknown as HandleItem | undefined;
      const handle = await item?.getAsFileSystemHandle?.().catch(() => null);
      openVideo(picked.video, handle?.kind === 'file' ? handle : undefined);
    }
    if (picked.subtitle) void addSubtitles(picked.subtitle);
  }

  async function choose() {
    const picker = (window as unknown as PickerWindow).showOpenFilePicker;
    if (!picker) return videoInput.current?.click();
    try {
      const [handle] = await picker();
      if (handle) openVideo(await handle.getFile(), handle);
    } catch (problem) {
      if ((problem as Error).name !== 'AbortError') setError('That file couldn’t be opened.');
    }
  }

  /** `ask` shows the browser's permission prompt, which needs a click. */
  async function restore(saved: LastVideo, ask: boolean) {
    const handle = saved.file?.handle;
    if (!handle) return ask ? choose() : undefined;
    const id = videoId.current;
    try {
      const access = { mode: 'read' } as const;
      const permission = await (ask ? handle.requestPermission?.(access) : handle.queryPermission?.(access));
      if (permission !== 'granted') return;
      const file = await handle.getFile();
      if (id === videoId.current) openVideo(file, handle);
    } catch {
      setError('The saved video couldn’t be opened. It may have moved.');
    }
  }

  function load(text: string) {
    const result = parseVideoLink(text);
    if ('video' in result) return show(result.video);
    setNote('');
    setError(result.error);
  }

  const dragging = useFileDrop((files, items) => void open(files, items));

  useEffect(() => {
    let cancelled = false;
    const id = videoId.current;
    void readLast()
      .catch(() => null)
      .then((saved) => {
        if (cancelled) return;
        // Something else was opened while reading.
        if (id === videoId.current && saved) {
          last.current = saved;
          if (video) {
            if (sameVideo(saved, identity(video))) {
              setLoop(saved.loop === true);
              if (saved.subtitles) {
                restored.current = true;
                setSubtitles(saved.subtitles);
              }
            }
          } else if (!saved.url && !linked) {
            setPending(saved);
            void restore(saved, false);
          }
        }
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
    // Only on the first visit.
  }, []);

  useEffect(() => {
    if (!ready || !video) return;
    last.current = { ...identity(video), subtitles, loop };
    void saveLast(last.current).catch(() => setError('This video couldn’t be saved for next time.'));
  }, [ready, video, subtitles, loop]);

  // Frees the file when it is replaced or closed, or the page is left.
  useEffect(() => {
    if (video?.kind === 'LOCAL') return () => URL.revokeObjectURL(video.url);
  }, [video]);

  // The player's Loop menu item fires no media event, so the attribute is watched.
  useEffect(() => {
    const player = element.current;
    if (!player) return;
    player.loop = loop;
    const watch = new MutationObserver(() => setLoop(player.loop));
    watch.observe(player, { attributeFilter: ['loop'] });
    return () => watch.disconnect();
  }, [video?.url, loop]);

  function start(player: HTMLVideoElement) {
    if (started.current === player.src) return;
    started.current = player.src;
    restoreVolume(player);
    player.play().catch((problem: Error) => {
      if (problem.name !== 'NotAllowedError') return;
      // Without a click, such as after a reload, browsers may only allow muted playback.
      forcedMute.current = true;
      player.muted = true;
      player.play().then(
        () => setNote('Your browser started this video muted. Use the volume button to turn sound on.'),
        () => {
          // Even that was refused, so the player's own play button takes over.
          forcedMute.current = false;
          player.muted = false;
        },
      );
    });
  }

  function volumeChanged(player: HTMLVideoElement) {
    if (forcedMute.current) {
      if (player.muted) return;
      forcedMute.current = false;
      setNote('');
    }
    saveVolume(player);
  }

  useEffect(() => {
    if (!ready || video?.kind !== 'LINK' || restored.current) return;
    const controller = new AbortController();
    search.current = controller;
    void findSubtitles(video.url, controller.signal).then((vtt) => {
      if (!vtt || controller.signal.aborted) return;
      setSubtitles({ tracks: [{ label: 'Subtitles', vtt }], offset: 0, shown: 0 });
      setNote('Found subtitles next to this video.');
    });
    return () => controller.abort();
  }, [ready, video]);

  // Picking a language must not recreate the tracks, so only their text and timing count here.
  useEffect(() => {
    if (!subtitles) return;
    const urls = subtitles.tracks.map(({ vtt }) => URL.createObjectURL(
      new Blob([shiftSubtitles(vtt, subtitles.offset)], { type: 'text/vtt' }),
    ));
    setSources(urls);
    return () => {
      setSources([]);
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [subtitles?.tracks, subtitles?.offset]);

  // `default` alone doesn't turn on a track added after the video has loaded.
  useEffect(() => {
    const player = element.current;
    if (!player || !sources.length) return;
    const added = () => [...player.querySelectorAll('track')].map(({ track }) => track);
    added().forEach((track, at) => {
      track.mode = at === subtitles?.shown ? 'showing' : 'disabled';
    });
    // Remembers the language picked in the player's menu.
    const picked = () => {
      const shown = added().findIndex(({ mode }) => mode === 'showing');
      if (shown < 0) return;
      setSubtitles((current) => (current && current.shown !== shown ? { ...current, shown } : current));
    };
    player.textTracks.addEventListener('change', picked);
    return () => player.textTracks.removeEventListener('change', picked);
  }, [sources]);

  function close() {
    setQueryLink();
    last.current = null;
    void forgetLast().catch(() => setError('The saved video couldn’t be removed.'));
    stopReading();
    videoId.current++;
    started.current = '';
    setSubtitles(null);
    setLoop(false);
    setVideo(null);
    setError('');
    setNote(subtitles ? 'Video and subtitles removed.' : 'Video removed.');
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 md:px-6">
      {video ? (
        <section
          aria-label="Player"
          className={cn('flex flex-col gap-3 rounded-2xl', dragging && 'outline-2 outline-offset-4 outline-primary outline-dashed')}
        >
          <div ref={setFrame} className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
            <VideoPlayer title={video.name}>
              <VideoSkin className="size-full" style={{ '--media-border-radius': '1rem' } as CSSProperties}>
                <Video
                  key={video.url} ref={element} src={video.url} playsInline preload="metadata"
                  // Tailwind's base styles give videos their own height, which leaves a gap below wide ones.
                  className="h-full! w-full!"
                  onCanPlay={(event) => start(event.currentTarget)}
                  onVolumeChange={(event) => volumeChanged(event.currentTarget)}
                  onError={() => setError(video.kind === 'LINK'
                    ? 'This video can’t be played. Check that the link goes straight to a video file your browser supports.'
                    : 'This video can’t be played. Support depends on your browser and the file’s codecs.')}
                >
                  {sources.map((source, at) => {
                    const track = subtitles?.tracks[at];
                    return track && (
                      <track
                        key={source} kind="subtitles" src={source} label={track.label}
                        srcLang={languageTag(track.language)} default={at === subtitles.shown}
                      />
                    );
                  })}
                </Video>
                <VideoOptions
                  frame={frame} slot={optionsSlot} offset={subtitles?.offset ?? null}
                  onShift={shift} onClose={close}
                />
              </VideoSkin>
            </VideoPlayer>
          </div>
          {reading && (
            <output className="flex flex-wrap items-center gap-2.5 text-muted-foreground">
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-primary motion-reduce:animate-none" />
              {reading}
              <Button
                variant="glass" className="ml-auto rounded-full"
                onClick={() => {
                  stopReading();
                  setNote('Stopped reading subtitles.');
                }}
              >
                <X aria-hidden="true" />Cancel
              </Button>
            </output>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden">
            {!subtitles && (
              <Button variant="glass" className="rounded-full" onClick={() => subtitleInput.current?.click()}>
                <Captions aria-hidden="true" />Add subtitles
              </Button>
            )}
            <div ref={setOptionsSlot} className="contents" />
            <input
              ref={subtitleInput} type="file" accept={SUBTITLE_ACCEPT} hidden
              onChange={(event) => {
                const [file] = event.target.files ?? [];
                if (file) void addSubtitles(file);
                // So choosing the same file again still counts as a change.
                event.target.value = '';
              }}
            />
          </div>
        </section>
      ) : (
        <>
          <input
            ref={videoInput} type="file" accept={VIDEO_ACCEPT} hidden
            onChange={(event) => {
              void open([...(event.target.files ?? [])]);
              event.target.value = '';
            }}
          />
          <Dropzone
            accept={VIDEO_ACCEPT} dragging={dragging} onFiles={(files) => void open(files)} onChoose={() => void choose()}
            actions={pending && (
              <Button variant="glass" className="h-11 max-w-full rounded-full px-5" onClick={() => void restore(pending, true)}>
                <History aria-hidden="true" />
                <span className="truncate">Restore {pending.name}</span>
              </Button>
            )}
            buttonLabel={<><FolderOpen aria-hidden="true" />Choose video</>}
          >
            <Upload aria-hidden="true" className="size-12 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">Drop a video here</h1>
            <p className="text-muted-foreground">Or drop a video and its subtitle file together. MP4, WebM or MKV.</p>
          </Dropzone>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              load(String(new FormData(event.currentTarget).get('url')));
            }}
          >
            <Input
              type="url" name="url" required aria-label="Video link" placeholder="Or paste a video link"
              className="h-11 flex-1 rounded-full px-4"
            />
            <Button type="submit" variant="glass" className="h-11 rounded-full px-5">
              <Link aria-hidden="true" />Load
            </Button>
          </form>
        </>
      )}
      {video && badgeSlot && createPortal(
        <span className="rounded-full border px-2.5 py-0.5 text-xs font-bold">{video.kind}</span>,
        badgeSlot,
      )}
      <output className="text-destructive empty:hidden">{error}</output>
      <output className="text-muted-foreground empty:hidden">{note}</output>
      {video?.kind !== 'LINK' && <p className="text-muted-foreground">Your video stays on your device. Couch only saves access to it, its subtitles and timing.</p>}
    </div>
  );
}
