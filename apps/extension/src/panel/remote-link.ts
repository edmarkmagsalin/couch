import { isRoomCode } from '@couch/core';

/** The remote's address with the name and room filled in, or `null` without a usable web address. */
export function remoteLink(webUrl: string | undefined, username: string, code: string) {
  if (!webUrl) return null;
  try {
    const url = new URL('/remote', webUrl);
    // The same parameters as v1.18.
    url.searchParams.set('username', username);
    url.searchParams.set('roomCode', code);
    return url.toString();
  } catch {
    return null;
  }
}

/** As in v1.18: the page being watched, with the room added. */
export function inviteLink(page: string, code: string) {
  const url = new URL(page);
  url.searchParams.set('roomCode', code);
  return url.toString();
}

/** The room in an invite link, or empty. */
export function inviteCode(page: string) {
  const code = new URL(page).searchParams.get('roomCode')?.trim().toLowerCase() ?? '';
  return isRoomCode(code) ? code : '';
}
