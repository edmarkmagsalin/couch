import { readSubtitles } from './subtitles';

/** Where subtitles with the video's name would be: `film.mp4` gives `film.srt` and `film.vtt`. */
export function nearbySubtitleLinks(videoUrl: string): string[] {
  const link = new URL(videoUrl);
  const extension = /\.[a-z0-9]{2,4}$/i;
  if (!extension.test(link.pathname)) return [];
  const path = link.pathname;
  return ['.srt', '.vtt'].map((next) => {
    link.pathname = path.replace(extension, next);
    return link.href;
  });
}

/** The first subtitle file found beside the video, as WebVTT, or null. */
export async function findSubtitles(
  videoUrl: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<string | null> {
  for (const url of nearbySubtitleLinks(videoUrl)) {
    try {
      const response = await request(url, { signal });
      if (!response.ok) continue;
      // Also rejects the web page some servers send for a missing file.
      const vtt = await readSubtitles(new File([await response.arrayBuffer()], 'nearby'));
      if (vtt) return vtt;
    } catch {
      // Missing, blocked by the video's server, or no longer wanted.
      if (signal.aborted) break;
    }
  }
  return null;
}
