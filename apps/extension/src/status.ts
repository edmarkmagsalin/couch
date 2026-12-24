/** What the panel shows about the connection. Cleared when the browser closes. */
export interface Status {
  code: string;
  /** Online usernames, host first. */
  online: string[];
  host: string;
  problem: string;
}

export const STATUS_KEY = 'couch-status';

export const writeStatus = (status: Status) => chrome.storage.session.set({ [STATUS_KEY]: status });

export async function readStatus(): Promise<Status | null> {
  return ((await chrome.storage.session.get(STATUS_KEY))[STATUS_KEY] as Status | undefined) ?? null;
}
