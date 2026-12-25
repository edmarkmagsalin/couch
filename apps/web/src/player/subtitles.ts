export const SUBTITLE_ACCEPT = '.srt,.vtt';

export const isSubtitle = ({ name }: File) => /\.(srt|vtt)$/i.test(name);

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})/g;

// Many older SRT files aren't UTF-8.
function decode(bytes: ArrayBuffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** The file as WebVTT text, or null when it holds no subtitles. */
export async function readSubtitles(file: File): Promise<string | null> {
  const text = decode(await file.arrayBuffer()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!text.includes('-->')) return null;
  return text.startsWith('WEBVTT') ? text : `WEBVTT\n\n${text}`;
}

/** Moves every cue by `seconds`, and writes the times the way WebVTT needs them. */
export function shiftSubtitles(vtt: string, seconds: number): string {
  const move = (_: string, hours = '0', minutes: string, secs: string, ms: string) => {
    const total = ((Number(hours) * 60 + Number(minutes)) * 60 + Number(secs)) * 1000 + Number(ms);
    return new Date(Math.max(0, total + Math.round(seconds * 1000))).toISOString().slice(11, 23);
  };
  // Only timing lines, so a time spoken in the dialogue stays as written.
  return vtt.replace(/^.*-->.*$/gm, (line) => line.replace(TIME, move));
}

export const offsetLabel = (seconds: number) =>
  seconds ? `${seconds > 0 ? '+' : ''}${seconds.toFixed(1)}s` : 'In sync';
