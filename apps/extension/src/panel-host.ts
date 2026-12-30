import { createRoom, joinRoom, leaveRoom, reactToMessage, sendMessage, type OutgoingMessage } from '@couch/core';
import { CHAT_PORT, type ChatFeed, type ChatSignal } from './chat-feed';
import { getClient } from './client';
import { TAB_KEY, type SyncedTab } from './messages';
import { panelKey, type PanelReply, type PanelRequest } from './panel-messages';
import { clearRoom, readRoom, saveRoom } from './room-store';

/** Room actions run here, so the page never gets the sign-in token. */
async function changeRoom(request: Extract<PanelRequest, { type: 'room' }>) {
  if (request.action === 'leave') {
    const room = await readRoom();
    if (room) await leaveRoom(getClient(), room);
    // The tab stays chosen, so its video sets or joins the next room.
    const tab = (await chrome.storage.session.get(TAB_KEY))[TAB_KEY] as SyncedTab | undefined;
    if (tab) await chrome.storage.session.set({ [TAB_KEY]: { ...tab, publish: true } });
    return clearRoom();
  }
  const options = { username: request.username, clientType: 'extension' as const };
  await saveRoom(await (request.action === 'create'
    ? createRoom(getClient(), options)
    : joinRoom(getClient(), request.code, options)));
}

async function send(message: OutgoingMessage) {
  const room = await readRoom();
  if (!room) throw new Error('Not in a room');
  await sendMessage(getClient(), room, message);
}

async function react(id: string, emoji: string | null) {
  const room = await readRoom();
  if (!room) throw new Error('Not in a room');
  await reactToMessage(getClient(), room.code, id, emoji);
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

/** Needs the room connection, so the service worker provides it. */
export interface VideoActions {
  check(): Promise<void>;
  sync(username: string): Promise<void>;
  seek(seconds: number): Promise<void>;
}

export function servePanel(chat: ChatFeed, video: VideoActions, showUnread: (tabId: number, count: number) => void) {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== CHAT_PORT || port.sender?.id !== chrome.runtime.id) return;
    const panel = chat.listen((update) => port.postMessage(update));
    port.onMessage.addListener((signal: ChatSignal) => panel.receive(signal));
    port.onDisconnect.addListener(panel.stop);
  });

  // Lets the panel read the connection status.
  void chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });

  chrome.runtime.onMessage.addListener((request: PanelRequest, sender, reply: (value: PanelReply) => void) => {
    if (sender.id !== chrome.runtime.id) return;
    if (request.type === 'panel') {
      const tabId = sender.tab?.id;
      if (tabId !== undefined) {
        void (request.open
          ? chrome.storage.session.set({ [panelKey(tabId)]: { hidden: !!request.hidden } })
          : chrome.storage.session.remove(panelKey(tabId)));
        if (!request.open) showUnread(tabId, 0);
      }
      return;
    }
    if (request.type === 'unread') {
      if (sender.tab?.id !== undefined) showUnread(sender.tab.id, request.count);
      return;
    }
    if (request.type === 'panel-state') {
      const tabId = sender.tab?.id;
      if (tabId === undefined) return;
      void chrome.storage.session.get(panelKey(tabId)).then((stored) => {
        reply({ hidden: !!(stored[panelKey(tabId)] as { hidden?: boolean } | undefined)?.hidden });
      });
      return true;
    }
    const work = async () => {
      if (request.type === 'send') return send(request.message);
      if (request.type === 'room') return changeRoom(request);
      if (request.type === 'react') return react(request.id, request.emoji);
      if (request.type === 'seek') return video.seek(request.seconds);
      return request.action === 'check' ? video.check() : video.sync(request.username);
    };
    work().then(
      () => reply({}),
      (error: { message?: string }) => reply({ error: error?.message || 'Something went wrong. Try again.' }),
    );
    // Keeps the reply open while the work is done.
    return true;
  });

  chrome.tabs.onUpdated.addListener((tabId, info) => {
    if (info.status !== 'complete') return;
    // Fails once the tab leaves the site the extension was allowed on.
    void restore(tabId).catch(() => {
      showUnread(tabId, 0);
      return chrome.storage.session.remove(panelKey(tabId));
    });
  });
  chrome.tabs.onRemoved.addListener((tabId) => {
    showUnread(tabId, 0);
    void chrome.storage.session.remove(panelKey(tabId));
  });
}
