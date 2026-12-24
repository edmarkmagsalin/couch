const KEY = 'couch-remote';

export interface Saved {
  username: string;
  /** Empty when not in a room. */
  code: string;
}

export const isRoomCode = (code: string) => /^[a-z0-9]{6}$/.test(code);

export function readSaved(): Saved {
  try {
    const { username, code } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      username: typeof username === 'string' ? username : '',
      code: typeof code === 'string' && isRoomCode(code) ? code : '',
    };
  } catch {
    return { username: '', code: '' };
  }
}

export function save(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage is blocked: a reload returns to the lobby.
  }
}
