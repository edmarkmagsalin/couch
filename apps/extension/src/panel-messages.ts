import type { OutgoingMessage } from '@couch/core';

/** What the panel asks of the service worker. */
export type PanelRequest =
  | { type: 'room'; action: 'create'; username: string }
  | { type: 'room'; action: 'join'; username: string; code: string }
  | { type: 'room'; action: 'leave' }
  | { type: 'panel'; open: boolean; hidden?: boolean }
  /** For the toolbar icon. 0 while the panel is shown. */
  | { type: 'unread'; count: number }
  | { type: 'positions'; action: 'check' }
  /** Move everyone to this user, if they are still the furthest behind. */
  | { type: 'positions'; action: 'sync'; username: string }
  | { type: 'seek'; seconds: number }
  /** Was this tab’s panel hidden before the page changed? */
  | { type: 'panel-state' }
  | { type: 'send'; message: OutgoingMessage }
  /** `null` removes this person’s reaction. */
  | { type: 'react'; id: string; emoji: string | null };

export interface PanelReply {
  error?: string;
  hidden?: boolean;
}

/** Session storage key: this tab has the panel open. */
export const panelKey = (tabId: number) => `couch-panel-${tabId}`;
