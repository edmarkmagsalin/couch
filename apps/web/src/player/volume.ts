const KEY = 'couch-player-volume';

type Volume = { volume: number; muted: boolean };

// Storage can be blocked, which makes even reading `localStorage` throw.
export function restoreVolume(target: Volume, storage?: Pick<Storage, 'getItem'>) {
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(KEY) ?? 'null') as Volume | null;
    if (!saved || !(saved.volume >= 0 && saved.volume <= 1)) return;
    target.volume = saved.volume;
    target.muted = saved.muted === true;
  } catch {
    // Keep the browser's volume.
  }
}

export function saveVolume({ volume, muted }: Volume, storage?: Pick<Storage, 'setItem'>) {
  try {
    (storage ?? localStorage).setItem(KEY, JSON.stringify({ volume, muted }));
  } catch {
    // The volume just won't be remembered.
  }
}
