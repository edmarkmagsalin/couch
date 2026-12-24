import type { PlaybackStatus } from '@couch/core';

export const PORT_NAME = 'couch-video';
/** Session storage key: the tab the person chose to sync. */
export const TAB_KEY = 'couch-tab';

export interface SyncedTab {
  id: number;
  /**
   * Just chosen. The host's video then sets the room, and a guest's video
   * starts at the host's position.
   */
  publish: boolean;
}

export interface VideoState {
  status: PlaybackStatus;
  timestamp: number;
}

export type FromTab =
  | { type: 'ready'; state: VideoState | null }
  | { type: 'resume' }
  | { type: 'action'; action: 'play' | 'pause' | 'seek'; timestamp: number }
  | { type: 'media'; title: string }
  | { type: 'volume'; volume: number | null }
  | { type: 'report'; id: number; state: VideoState | null; volume: number | null };

export type ToTab =
  | { type: 'apply'; state: VideoState }
  | { type: 'ask'; id: number }
  | { type: 'set-volume'; volume: number }
  /** Report `ready` again. */
  | { type: 'hello' }
  | { type: 'stop' };
