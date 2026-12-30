export function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secondsText = String(total % 60).padStart(2, '0');

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${secondsText}`
    : `${minutes}:${secondsText}`;
}

/** Accepts `M:SS` or `H:MM:SS`. */
export function parseTimestamp(value: string): number | null {
  const parts = value.trim().split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return null;

  const [seconds = 0, minutes = 0, hours = 0] = parts.map(Number).reverse();
  if (seconds > 59 || (parts.length === 3 && minutes > 59)) return null;

  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isSafeInteger(total) ? total : null;
}

export function parseSeekCommand(text: string): number | null {
  const match = /^\/seek\+(\d+:\d{2}(?::\d{2})?)$/.exec(text.trim());
  return match?.[1] ? parseTimestamp(match[1]) : null;
}

export interface TextPart {
  text: string;
  /** Set when this part is a video time. */
  seconds?: number;
}

/** Cuts text around `M:SS` and `H:MM:SS`, so they can be clicked. */
export function splitTimestamps(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  // Not inside a word, address or longer number.
  for (const match of text.matchAll(/(?<![\w:./])\d{1,3}:\d{2}(?::\d{2})?(?![\w:])/g)) {
    const seconds = parseTimestamp(match[0]);
    if (seconds === null) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: match[0], seconds });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

export interface LinkPart {
  text: string;
  /** Set when this part is a web address. */
  url?: string;
}

/** Drops punctuation that ends the sentence, not the address. */
function trimLink(link: string): string {
  let url = link;
  while (/[.,;:!?'\]]$/.test(url) || (url.endsWith(')') && url.split(')').length > url.split('(').length)) {
    url = url.slice(0, -1);
  }
  return url;
}

/** Cuts text around `http://` and `https://` addresses. */
export function splitLinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let end = 0;
  for (const match of text.matchAll(/\bhttps?:\/\/[^\s<>"]+/gi)) {
    const url = trimLink(match[0]);
    // Nothing after the slashes isn't an address.
    if (/^https?:\/\/$/i.test(url)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: url, url });
    end = match.index + url.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
