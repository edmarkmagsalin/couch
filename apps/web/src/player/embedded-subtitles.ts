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

/** Reads one text subtitle track from a video file as WebVTT. */
export async function readEmbeddedSubtitles(
  video: File,
  { signal, createEngine, onStage, index }: Options,
): Promise<Embedded> {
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
    const tracks = textTracks(all);
    const track = index === undefined ? pickTrack(tracks) : tracks.find((next) => next.index === index);
    if (!track) return { status: all.length ? 'unsupported' : 'none' };

    onStage?.('reading', track);
    const { code } = await engine.run(['-i', input, '-map', `0:${track.index}`, '-c:s', 'webvtt', 'subtitle.vtt']);
    signal.throwIfAborted();
    if (code !== 0) throw new Error('The subtitle track couldn’t be converted.');
    const vtt = await engine.read('subtitle.vtt');
    signal.throwIfAborted();
    if (!vtt.includes('-->')) throw new Error('The subtitle track is empty.');
    return { status: 'loaded', vtt, track, tracks };
  } catch (problem) {
    // A closed engine fails in its own way; report it as cancelled.
    signal.throwIfAborted();
    throw problem;
  } finally {
    signal.removeEventListener('abort', stop);
    engine.close();
  }
}
