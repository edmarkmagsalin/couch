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

export interface PlayerPosition {
  username: string;
  /** `null` when unavailable. */
  timestamp: number | null;
}

export interface PositionCheck {
  heading: string;
  /** The furthest behind user, when a sync is worth offering. */
  syncTarget: string | null;
  positions: PlayerPosition[];
}

/** One name’s reaction to a message. */
export interface MessageReaction {
  username: string;
  emoji: string;
}

export interface ChatMessage {
  id?: string;
  sender: string;
  text: string;
  time: number;
  seenBy?: string[];
  reactions?: MessageReaction[];
  replyTo?: ReplyReference;
  highlightedUsernames?: string[];
  positionCheck?: PositionCheck;
}
