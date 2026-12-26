/** A file the browser can reopen later. Only Chromium has these so far. */
export type VideoHandle = {
  kind: 'file' | 'directory';
  getFile(): Promise<File>;
  queryPermission?(descriptor: { mode: 'read' }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: 'read' }): Promise<PermissionState>;
};

export type Subtitles = {
  tracks: { label: string; language?: string; vtt: string }[];
  offset: number;
  /** The track last picked in the player's captions menu. */
  shown: number;
};

/** Reads what was saved before there could be several tracks. */
export function upgradeSubtitles(saved: unknown): Subtitles | null {
  const old = saved as (Partial<Subtitles> & { vtt?: string; embedded?: unknown }) | null;
  if (old?.tracks) return old as Subtitles;
  // One track from inside the video is dropped, so that all of them are read again.
  if (!old?.vtt || old.embedded) return null;
  return { tracks: [{ label: 'Subtitles', vtt: old.vtt }], offset: old.offset ?? 0, shown: 0 };
}

export type FileDetails = { size: number; modified: number; handle?: VideoHandle };

/** The video itself is never stored: a local one keeps only access to the file. */
export type LastVideo = { name: string; url?: string; file?: FileDetails; subtitles: Subtitles | null; loop?: boolean };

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

export async function readLast(): Promise<LastVideo | null> {
  const saved = (await run('readonly', (store) => store.get('last'))) as LastVideo | undefined;
  return saved ? { ...saved, subtitles: upgradeSubtitles(saved.subtitles) } : null;
}

export const saveLast = (last: LastVideo) => run('readwrite', (store) => store.put(last, 'last'));

export const forgetLast = () => run('readwrite', (store) => store.delete('last'));
