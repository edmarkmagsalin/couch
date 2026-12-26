/** What this needs from ffmpeg, so tests can run without it. */
export type Engine = {
  /** Loads ffmpeg and makes the video readable to it, without copying it into memory. */
  open(video: File): Promise<string>;
  /** Resolves with the exit code and everything ffmpeg printed. */
  run(args: string[]): Promise<{ code: number; log: string }>;
  read(path: string): Promise<string>;
  close(): void;
};

export type Track = { index: number; codec: string; language?: string; title?: string; isDefault: boolean };

export type Embedded =
  | { status: 'loaded'; vtt: string; track: Track; tracks: Track[] }
  // `unsupported` means there are subtitles, but none are text, such as PGS or VobSub images.
  | { status: 'none' | 'unsupported' };

export type AllEmbedded =
  /** `index` is the track to show first. */
  | { status: 'loaded'; subtitles: { track: Track; vtt: string }[]; index: number }
  | { status: 'none' | 'unsupported' };

export type Stage = 'loading' | 'checking' | 'reading';

type Options = {
  signal: AbortSignal;
  createEngine: () => Promise<Engine>;
  /** `track` is given once one is being read. */
  onStage?: (stage: Stage, track?: Track) => void;
  /** A track the viewer picked, instead of the usual one. */
  index?: number;
};

const TEXT_CODECS = ['subrip', 'ass', 'ssa', 'webvtt', 'text'];

const STREAM = /^\s*Stream #0:(\d+)(?:\[[^\]]*\])?(?:\(([^)]*)\))?:\s*(\w+):\s*([^\s,]+)(.*)$/;

/** The subtitle tracks listed in what `ffmpeg -i` prints. */
export function parseTracks(log: string): Track[] {
  const tracks: Track[] = [];
  // The track whose metadata lines are being read.
  let current: Track | undefined;
  for (const line of log.split(/\r?\n/)) {
    const stream = line.match(STREAM);
    if (stream) {
      const [, index, language, type, codec, rest] = stream;
      current = type === 'Subtitle'
        ? { index: Number(index), codec: codec!.toLowerCase(), language, isDefault: rest!.includes('(default)') }
        : undefined;
      if (current) tracks.push(current);
      continue;
    }
    const title = line.match(/^\s*title\s*:\s*(.+)$/i);
    if (title && current) current.title = title[1]!.trim();
  }
  return tracks;
}

export const textTracks = (tracks: Track[]) => tracks.filter(({ codec }) => TEXT_CODECS.includes(codec));

/** The file's default track, then English, then the first. */
export const pickTrack = (tracks: Track[]) =>
  tracks.find((track) => track.isDefault) ?? tracks.find(({ language }) => language === 'eng') ?? tracks[0];

function languageName(code?: string) {
  if (!code || code === 'und') return;
  try {
    return new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(code);
  } catch {
    // Some files hold codes that aren't valid.
  }
}

export function stageLabel(stage: Stage, track?: Track) {
  if (stage === 'loading') return 'Loading the subtitle reader…';
  if (stage === 'checking') return 'Checking for embedded subtitles…';
  const language = languageName(track?.language);
  return language ? `Reading the ${language} subtitles…` : 'Reading the subtitles…';
}

/** What the track picker shows for each, numbering any that would look the same. */
export function trackLabels(tracks: Track[]) {
  const labels = tracks.map(({ language, title }) => {
    const name = languageName(language);
    if (!title) return name ?? 'Unnamed';
    return !name || title.includes(name) ? title : `${name} – ${title}`;
  });
  return labels.map((label, at) => (
    labels.indexOf(label) === labels.lastIndexOf(label) ? label : `${label} (track ${at + 1})`
  ));
}

type Session = { engine: Engine; input: string; all: Track[]; tracks: Track[] };

/** Opens the video, lists its tracks and closes ffmpeg after `use`, or on cancel. */
async function withTracks<T>(
  video: File,
  { signal, createEngine, onStage }: Options,
  use: (session: Session) => Promise<T>,
): Promise<T> {
  signal.throwIfAborted();
  onStage?.('loading');
  const engine = await createEngine();
  // Closing is the only way to stop ffmpeg part way.
  const stop = () => engine.close();
  signal.addEventListener('abort', stop);
  try {
    signal.throwIfAborted();
    const input = await engine.open(video);
    signal.throwIfAborted();

    onStage?.('checking');
    // Fails for having no output, after printing what the file holds.
    const { log } = await engine.run(['-hide_banner', '-i', input]);
    signal.throwIfAborted();
    const all = parseTracks(log);
    return await use({ engine, input, all, tracks: textTracks(all) });
  } catch (problem) {
    // A closed engine fails in its own way; report it as cancelled.
    signal.throwIfAborted();
    throw problem;
  } finally {
    signal.removeEventListener('abort', stop);
    engine.close();
  }
}

const output = (track: Track, path: string) => ['-map', `0:${track.index}`, '-c:s', 'webvtt', path];

/** The converted file, or nothing if it has no timed lines. */
async function readCues(engine: Engine, path: string, signal: AbortSignal) {
  const vtt = await engine.read(path);
  signal.throwIfAborted();
  return vtt.includes('-->') ? vtt : undefined;
}

/** Reads one text subtitle track from a video file as WebVTT. */
export function readEmbeddedSubtitles(video: File, options: Options): Promise<Embedded> {
  const { signal, onStage, index } = options;
  return withTracks<Embedded>(video, options, async ({ engine, input, all, tracks }) => {
    const track = index === undefined ? pickTrack(tracks) : tracks.find((next) => next.index === index);
    if (!track) return { status: all.length ? 'unsupported' : 'none' };

    onStage?.('reading', track);
    const { code } = await engine.run(['-i', input, ...output(track, 'subtitle.vtt')]);
    signal.throwIfAborted();
    if (code !== 0) throw new Error('The subtitle track couldn’t be converted.');
    const vtt = await readCues(engine, 'subtitle.vtt', signal);
    if (!vtt) throw new Error('The subtitle track is empty.');
    return { status: 'loaded', vtt, track, tracks };
  });
}

/** Reads every text subtitle track, leaving out any that are empty or broken. */
export function readAllEmbeddedSubtitles(video: File, options: Omit<Options, 'index'>): Promise<AllEmbedded> {
  const { signal, onStage } = options;
  return withTracks<AllEmbedded>(video, options, async ({ engine, input, all, tracks }) => {
    if (!tracks.length) return { status: all.length ? 'unsupported' : 'none' };

    onStage?.('reading');
    const path = (track: Track) => `${track.index}.vtt`;
    // One pass over the video for all of them.
    const together = await engine.run(['-i', input, ...tracks.flatMap((track) => output(track, path(track)))]);
    signal.throwIfAborted();

    const subtitles: { track: Track; vtt: string }[] = [];
    for (const track of tracks) {
      // One bad track fails the whole pass, so then convert them one by one.
      if (together.code !== 0) {
        const { code } = await engine.run(['-y', '-i', input, ...output(track, path(track))]);
        signal.throwIfAborted();
        if (code !== 0) continue;
      }
      const vtt = await readCues(engine, path(track), signal);
      if (vtt) subtitles.push({ track, vtt });
    }
    const first = pickTrack(subtitles.map(({ track }) => track));
    if (!first) throw new Error('No subtitle track could be read.');
    return { status: 'loaded', subtitles, index: first.index };
  });
}
