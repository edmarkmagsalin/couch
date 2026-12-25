import type { FileDetails } from './last-video';

export type Source = { url: string; name: string; kind: 'LOCAL' | 'LINK'; file?: FileDetails };

type Linked = { video: Source } | { error: string };

export function parseVideoLink(text: string): Linked {
  let link: URL;
  try {
    link = new URL(text.trim());
  } catch {
    return { error: 'Enter a valid link to a video file.' };
  }
  if (!/^https?:$/.test(link.protocol)) return { error: 'Video links must start with http:// or https://.' };
  let name = link.pathname.split('/').filter(Boolean).pop() ?? link.hostname;
  try {
    name = decodeURIComponent(name);
  } catch {
    // Not valid encoding, so show it as written.
  }
  return { video: { url: link.href, name, kind: 'LINK' } };
}

/** The link in `?url=`, or null without one. */
export function linkFromQuery(search = ''): Linked | null {
  const text = new URLSearchParams(search).get('url');
  return text ? parseVideoLink(text) : null;
}

/** The page address with `?url=` set to the link, or without it. */
export function withQueryLink(page: string, link?: string): string {
  const address = new URL(page);
  if (link) address.searchParams.set('url', link);
  else address.searchParams.delete('url');
  return address.href;
}

export function setQueryLink(link?: string) {
  const next = withQueryLink(location.href, link);
  if (next !== location.href) history.replaceState(null, '', next);
}
