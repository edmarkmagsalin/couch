import { Button, cn, Dropzone, Input, useFileDrop } from '@couch/ui';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import '@videojs/react/video/skin.css';
import { Captions, CaptionsOff, FolderOpen, Link, Play, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { pickFiles, VIDEO_ACCEPT } from '../player/local-video';
import { findSubtitles } from '../player/nearby-subtitles';
import { offsetLabel, readSubtitles, shiftSubtitles, SUBTITLE_ACCEPT } from '../player/subtitles';
import { forgetQueryLink, linkFromQuery, parseVideoLink, type Source } from '../player/video-link';
import { restoreVolume, saveVolume } from '../player/volume';

export function Player() {
  const [linked] = useState(() => linkFromQuery(globalThis.location?.search));
  const [video, setVideo] = useState<Source | null>(linked && 'video' in linked ? linked.video : null);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState(linked && 'error' in linked ? linked.error : '');
  const [note, setNote] = useState('');
  const [subtitles, setSubtitles] = useState<{ vtt: string; offset: number } | null>(null);
  const [track, setTrack] = useState('');
  const element = useRef<HTMLVideoElement>(null);
  const subtitleInput = useRef<HTMLInputElement>(null);
  // Changes with the video, so a slow subtitle read can't land on the next one.
  const videoId = useRef(0);
  const search = useRef<AbortController>(null);
  // The link already played, so seeking or buffering doesn't start it again.
  const started = useRef('');
  const [badgeSlot, setBadgeSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setBadgeSlot(document.getElementById('header-badge')), []);

  function removeSubtitles() {
    setSubtitles(null);
    setNote('');
  }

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
    setError('');
    setNote('Subtitles loaded. Turn captions on or off in the video controls.');
    setSubtitles({ vtt, offset: 0 });
  }

  const shift = (by: number) => setSubtitles((current) => current && { ...current, offset: current.offset + by });

  function show(next: Source) {
    forgetQueryLink();
    videoId.current++;
    started.current = '';
    setSubtitles(null);
    setError('');
    setNote('');
    setBlocked(false);
    setVideo(next);
  }

  function open(files: File[]) {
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
      show({ url: URL.createObjectURL(picked.video), name: picked.video.name, kind: 'LOCAL' });
    }
    if (picked.subtitle) void addSubtitles(picked.subtitle);
  }

  function load(text: string) {
    const result = parseVideoLink(text);
    if ('video' in result) return show(result.video);
    setNote('');
    setError(result.error);
  }

  const dragging = useFileDrop(open);

  // Frees the file when it is replaced or closed, or the page is left.
  useEffect(() => {
    if (video?.kind === 'LOCAL') return () => URL.revokeObjectURL(video.url);
  }, [video]);

  function start(player: HTMLVideoElement) {
    if (started.current === player.src) return;
    started.current = player.src;
    restoreVolume(player);
    player.play().catch((problem: Error) => {
      if (problem.name === 'NotAllowedError') setBlocked(true);
    });
  }

  useEffect(() => {
    if (video?.kind !== 'LINK') return;
    const controller = new AbortController();
    search.current = controller;
    void findSubtitles(video.url, controller.signal).then((vtt) => {
      if (!vtt || controller.signal.aborted) return;
      setSubtitles({ vtt, offset: 0 });
      setNote('Found subtitles next to this video.');
    });
    return () => controller.abort();
  }, [video]);

  useEffect(() => {
    if (!subtitles) return;
    const url = URL.createObjectURL(
      new Blob([shiftSubtitles(subtitles.vtt, subtitles.offset)], { type: 'text/vtt' }),
    );
    setTrack(url);
    return () => {
      setTrack('');
      URL.revokeObjectURL(url);
    };
  }, [subtitles]);

  // `default` alone doesn't turn on a track added after the video has loaded.
  useEffect(() => {
    const added = element.current?.textTracks[0];
    if (track && added) added.mode = 'showing';
  }, [track]);

  function close() {
    forgetQueryLink();
    videoId.current++;
    started.current = '';
    setSubtitles(null);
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
          <div className="relative">
            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
              <VideoPlayer title={video.name}>
                <VideoSkin className="size-full">
                  <Video
                    key={video.url} ref={element} src={video.url} playsInline preload="metadata"
                    onCanPlay={(event) => start(event.currentTarget)}
                    onPlay={() => setBlocked(false)}
                    onVolumeChange={(event) => saveVolume(event.currentTarget)}
                    onError={() => setError(video.kind === 'LINK'
                      ? 'This video can’t be played. Check that the link goes straight to a video file your browser supports.'
                      : 'This video can’t be played. Support depends on your browser and the file’s codecs.')}
                  >
                    {track && <track key={track} kind="subtitles" label="Subtitles" src={track} default />}
                  </Video>
                </VideoSkin>
              </VideoPlayer>
            </div>
            {blocked && (
              <Button className="absolute inset-0 m-auto h-11 w-max rounded-full px-5" onClick={() => void element.current?.play()}>
                <Play aria-hidden="true" />Press to play
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {subtitles ? (
              <>
                <Button variant="glass" className="rounded-full" aria-label="Show subtitles earlier" onClick={() => shift(-0.5)}>
                  -0.5s
                </Button>
                <output className="min-w-16 text-center text-sm">{offsetLabel(subtitles.offset)}</output>
                <Button variant="glass" className="rounded-full" aria-label="Show subtitles later" onClick={() => shift(0.5)}>
                  +0.5s
                </Button>
                <Button variant="glass" className="rounded-full" onClick={removeSubtitles}>
                  <CaptionsOff aria-hidden="true" />Remove subtitles
                </Button>
              </>
            ) : (
              <Button variant="glass" className="rounded-full" onClick={() => subtitleInput.current?.click()}>
                <Captions aria-hidden="true" />Add subtitles
              </Button>
            )}
            <input
              ref={subtitleInput} type="file" accept={SUBTITLE_ACCEPT} hidden
              onChange={(event) => {
                const [file] = event.target.files ?? [];
                if (file) void addSubtitles(file);
                // So choosing the same file again still counts as a change.
                event.target.value = '';
              }}
            />
            <Button variant="glass" className="rounded-full" onClick={close}>
              <X aria-hidden="true" />Close video
            </Button>
          </div>
        </section>
      ) : (
        <>
          <Dropzone
            accept={VIDEO_ACCEPT} dragging={dragging} onFiles={open}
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
      {video?.kind !== 'LINK' && <p className="text-muted-foreground">Your video stays on your device.</p>}
    </div>
  );
}
