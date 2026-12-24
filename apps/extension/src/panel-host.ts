import { createRoom, joinRoom, leaveRoom } from '@couch/core';
import { getClient } from './client';
import { TAB_KEY } from './messages';
import { panelKey, type PanelReply, type PanelRequest } from './panel-messages';
import { clearRoom, readRoom, saveRoom } from './room-store';

/** Room actions run here, so the page never gets the sign-in token. */
async function changeRoom(request: Extract<PanelRequest, { type: 'room' }>) {
  if (request.action === 'leave') {
    const room = await readRoom();
    if (room) await leaveRoom(getClient(), room);
    await chrome.storage.session.remove(TAB_KEY);
    return clearRoom();
  }
  const options = { username: request.username, clientType: 'extension' as const };
  await saveRoom(await (request.action === 'create'
    ? createRoom(getClient(), options)
    : joinRoom(getClient(), request.code, options)));
}

/** Puts the panel back after a new page, without closing one that is still there. */
async function restore(tabId: number) {
  const key = panelKey(tabId);
  if (!(await chrome.storage.session.get(key))[key]) return;
  const [check] = await chrome.scripting.executeScript({
    target: { tabId }, func: () => !!document.querySelector('couch-panel'),
  });
  if (!check?.result) await chrome.scripting.executeScript({ target: { tabId }, files: ['panel.js'] });
}

export function servePanel() {
  // Lets the panel read the connection status.
  void chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });

  chrome.runtime.onMessage.addListener((request: PanelRequest, sender, reply: (value: PanelReply) => void) => {
    if (sender.id !== chrome.runtime.id) return;
    if (request.type === 'panel') {
      const tabId = sender.tab?.id;
      if (tabId !== undefined) {
        void (request.open
          ? chrome.storage.session.set({ [panelKey(tabId)]: true })
          : chrome.storage.session.remove(panelKey(tabId)));
      }
      return;
    }
    changeRoom(request).then(
      () => reply({}),
      (error: { message?: string }) => reply({ error: error?.message || 'Something went wrong. Try again.' }),
    );
    // Keeps the reply open while the room changes.
    return true;
  });

  chrome.tabs.onUpdated.addListener((tabId, info) => {
    if (info.status !== 'complete') return;
    // Fails once the tab leaves the site the extension was allowed on.
    void restore(tabId).catch(() => chrome.storage.session.remove(panelKey(tabId)));
  });
  chrome.tabs.onRemoved.addListener((tabId) => void chrome.storage.session.remove(panelKey(tabId)));
}
