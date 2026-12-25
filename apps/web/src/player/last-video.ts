import type { Track } from './embedded-subtitles';

/** A file the browser can reopen later. Only Chromium has these so far. */
export type VideoHandle = {
  kind: 'file' | 'directory';
  getFile(): Promise<File>;
  queryPermission?(descriptor: { mode: 'read' }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: 'read' }): Promise<PermissionState>;
};

export type Subtitles = {
  vtt: string;
  offset: number;
  /** Set when read from inside the video, so another of its tracks can be picked. */
  embedded?: { tracks: Track[]; index: number };
};

export type FileDetails = { size: number; modified: number; handle?: VideoHandle };

/** The video itself is never stored: a local one keeps only access to the file. */
export type LastVideo = { name: string; url?: string; file?: FileDetails; subtitles: Subtitles | null };

type Identity = Pick<LastVideo, 'name' | 'url' | 'file'>;

export function sameVideo(last: LastVideo | null, next: Identity): boolean {
  if (!last) return false;
  if (next.url || last.url) return next.url === last.url;
  return next.name === last.name && next.file?.size === last.file?.size && next.file?.modified === last.file?.modified;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('couch-player', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction('videos', mode);
    const request = action(transaction.objectStore('videos'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => database.close());
}

export const readLast = async (): Promise<LastVideo | null> =>
  ((await run('readonly', (store) => store.get('last'))) as LastVideo | undefined) ?? null;

export const saveLast = (last: LastVideo) => run('readwrite', (store) => store.put(last, 'last'));

export const forgetLast = () => run('readwrite', (store) => store.delete('last'));
