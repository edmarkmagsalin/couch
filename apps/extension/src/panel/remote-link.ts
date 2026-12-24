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
