/** What the panel asks of the service worker. */
export type PanelRequest =
  | { type: 'room'; action: 'create'; username: string }
  | { type: 'room'; action: 'join'; username: string; code: string }
  | { type: 'room'; action: 'leave' }
  | { type: 'panel'; open: boolean };

export interface PanelReply {
  error?: string;
}

/** Session storage key: this tab has the panel open. */
export const panelKey = (tabId: number) => `couch-panel-${tabId}`;
