export type ClientType = 'extension' | 'remote';
export type PlaybackStatus = 'playing' | 'paused';

export interface PlaybackState {
  status: PlaybackStatus;
  /** Video position in seconds at `updatedAt`. */
  timestamp: number;
  /** Epoch milliseconds. */
  updatedAt: number;
}

export interface Participant {
  /** Unique per connected device. */
  id: string;
  username: string;
  clientType: ClientType;
}

export interface ReplyReference {
  id: string;
  sender: string;
  text: string;
}

export interface ChatMessage {
  id?: string;
  sender: string;
  text: string;
  time: number;
  seenBy?: string[];
  replyTo?: ReplyReference;
  highlightedUsernames?: string[];
}
