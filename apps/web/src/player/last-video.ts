import type { Source } from './video-link';

const KEY = 'couch-player-last';

export type Subtitles = { vtt: string; offset: number };

/** A local file is only remembered by name, because the page can't reopen it. */
export type LastVideo = { name: string; url?: string; subtitles?: Subtitles };

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const linkOf = ({ kind, url }: Source) => (kind === 'LINK' ? url : undefined);

export function readLast(storage?: Store): LastVideo | null {
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(KEY) ?? 'null') as LastVideo | null;
    if (typeof saved?.name !== 'string') return null;
    const { name, url, subtitles } = saved;
    const usable = typeof subtitles?.vtt === 'string' && Number.isFinite(subtitles.offset);
    return { name, url: typeof url === 'string' ? url : undefined, subtitles: usable ? subtitles : undefined };
  } catch {
    return null;
  }
}

export function saveLast(video: Source, subtitles: Subtitles | null, storage?: Store) {
  const last: LastVideo = { name: video.name, url: linkOf(video), subtitles: subtitles ?? undefined };
  try {
    (storage ?? localStorage).setItem(KEY, JSON.stringify(last));
  } catch {
    // Better to remember nothing than an older video.
    forgetLast(storage);
  }
}

export function forgetLast(storage?: Store) {
  try {
    (storage ?? localStorage).removeItem(KEY);
  } catch {
    // Storage is blocked, so nothing was saved.
  }
}

/** The saved subtitles, if they belong to this video. */
export function savedSubtitles(last: LastVideo | null, video: Source): Subtitles | null {
  return last && last.name === video.name && last.url === linkOf(video) ? (last.subtitles ?? null) : null;
}
