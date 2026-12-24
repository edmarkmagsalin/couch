import type { PlaybackAction, PlaybackStatus } from '@couch/core';
import type { FromTab, ToTab, VideoState } from './messages';

/** Waits before announcing play or pause, so the ones around a seek stay out of the chat. */
export const ANNOUNCE_DELAY_MS = 500;

export interface TabSyncDeps {
  /** The room's position right now. */
  roomState(): Promise<VideoState>;
  /** Where someone joining starts: the host's actual position. */
  joinState(): Promise<VideoState>;
  setPlayback(timestamp: number, status?: PlaybackStatus): Promise<void>;
  logAction(action: PlaybackAction, timestamp: number): Promise<void>;
  logMedia(title: string): Promise<void>;
  send(message: ToTab): void;
  onError(error: unknown): void;
}

/** What to do with each message from the synced tab. */
export function createTabSync(deps: TabSyncDeps) {
  let queue = Promise.resolve();
  let announcement: ReturnType<typeof setTimeout> | undefined;
  const run = (task: () => Promise<void>) => {
    // In turn, so a slow request can't overwrite a later action.
    queue = queue.then(task).catch(deps.onError);
    return queue;
  };

  const move = (read: () => Promise<VideoState>) =>
    run(async () => deps.send({ type: 'apply', state: await read() }));
  const apply = () => move(deps.roomState);

  return {
    apply,
    handle(message: Exclude<FromTab, { type: 'volume' | 'report' }>, start?: 'publish' | 'join'): Promise<void> {
      if (message.type === 'ready' && start === 'publish' && message.state) {
        const { timestamp, status } = message.state;
        return run(() => deps.setPlayback(timestamp, status));
      }
      if (message.type === 'ready' && start === 'join') return move(deps.joinState);
      if (message.type === 'ready' || message.type === 'resume') return apply();
      if (message.type === 'media') return run(() => deps.logMedia(message.title));

      const { action, timestamp } = message;
      clearTimeout(announcement);
      const announce = () => void run(() => deps.logAction(action, timestamp));
      if (action === 'seek') announce();
      else announcement = setTimeout(announce, ANNOUNCE_DELAY_MS);
      return run(() => deps.setPlayback(
        timestamp,
        action === 'seek' ? undefined : action === 'play' ? 'playing' : 'paused',
      ));
    },
  };
}
