export type Source = { url: string; name: string; kind: 'LOCAL' | 'LINK' };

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

/** Drops `?url=`, so a reload doesn't bring back a video that was closed or replaced. */
export function forgetQueryLink() {
  const page = new URL(location.href);
  if (!page.searchParams.has('url')) return;
  page.searchParams.delete('url');
  history.replaceState(null, '', page);
}
