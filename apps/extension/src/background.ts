import {
  checkPositions, connectPresence, connectRequests, connectTyping, currentPosition, fetchHistory, fetchJoinState, fetchPlayback,
  joinRoom, NAME_MAX_LENGTH,
  followMessages, followPlayback, listUsernames, logMediaChange, logPlaybackAction, markSeen, measureClockOffset, publishVolume,
  REPLY_TIMEOUT_MS, scheduleStatusChecks, servePlayer, setPlayback, syncToFurthestBehind,
  type Membership, type Participant, type PlaybackState, type PositionSource, type Requests,
} from '@couch/core';
import { createChatFeed } from './chat-feed';
import { getClient } from './client';
import { createConnector } from './connector';
import { PORT_NAME, TAB_KEY, type FromTab, type SyncedTab, type VideoState } from './messages';
import { clearRoom, readRoom, saveRoom } from './room-store';
import { createToggle } from './toggle';
import { panelKey } from './panel-messages';
import { writeStatus, type Status } from './status';
import { servePanel } from './panel-host';
import { createTabIcon } from './tab-icon';
import { createTabPlayer } from './tab-player';
import { createTabSync } from './tab-sync';
import { createUnreadBadge } from './unread-badge';

const ALARM = 'couch-reconnect';
const UNREAD_KEY = 'couch-unread';

let status: Status = { code: '', online: [], host: '', problem: '' };
const update = (change: Partial<Status>) => {
  status = { ...status, ...change };
  void writeStatus(status);
  void paintIcon();
};
const fail = () => update({ problem: 'Connection problem. Retrying.' });

/** The room that is connected, and how far this computer's clock is off. */
let live: Membership | null = null;
let offset = 0;
let port: chrome.runtime.Port | null = null;
let channel: Awaited<ReturnType<typeof connectPresence>>['channel'] | null = null;

const tabPlayer = createTabPlayer((message) => {
  port?.postMessage(message);
  return port !== null;
});

let requests: Requests | null = null;
/** What a position check needs. `null` until the room is connected. */
let positionSource: (() => Promise<PositionSource>) | null = null;
/** Settles when the channel can hear replies, or after giving up on it. */
let subscribed = Promise.resolve();

/** Keeps the remote's slider in step. `null` means there is no video. */
const shareVolume = (volume: number | null) => {
  if (channel && live) void publishVolume(channel, live, volume).catch(fail);
};

const toVideo = (state: PlaybackState): VideoState =>
  ({ status: state.status, timestamp: currentPosition(state, Date.now() + offset) });

const room = () => {
  if (!live) throw new Error('Not connected to a room');
  return live.code;
};

const tabSync = createTabSync({
  roomState: async () => toVideo(await fetchPlayback(getClient(), room())),
  joinState: async () => {
    await subscribed;
    if (!live || !requests) throw new Error('Not connected to a room');
    const membership = { ...live, host: status.host };
    return toVideo(await fetchJoinState(getClient(), requests, membership, offset));
  },
  setPlayback: (timestamp, state) => setPlayback(getClient(), room(), timestamp, state),
  logAction: (action, timestamp) => logPlaybackAction(getClient(), room(), action, timestamp),
  logMedia: (title) => logMediaChange(getClient(), room(), title),
  send: (message) => port?.postMessage(message),
  onError: fail,
});

const chat = createChatFeed(
  (code) => fetchHistory(getClient(), code),
  async (messages) => {
    if (live) await markSeen(getClient(), live, messages);
  },
  // Not `fail`: a missed seen mark is no reason to report the connection.
  (error) => console.warn('Couch: chat update failed', error),
);

const readTab = async () =>
  (await chrome.storage.session.get(TAB_KEY))[TAB_KEY] as SyncedTab | undefined;

/** A tab chosen before there was a room reports again, so its video can set or join it. */
async function resync() {
  if ((await readTab())?.publish) port?.postMessage({ type: 'hello' });
  else await tabSync.apply();
}

const paintIcon = createTabIcon({
  readTab,
  status: () => status,
  setIcon: (tabId, path) => chrome.action.setIcon({ tabId, path }),
});

const connect = createConnector(async (next: Membership) => {
  live = null;
  channel = null;
  positionSource = null;
  chat.setRoom(next.code);
  update({ code: next.code, online: [], host: next.host, problem: '' });
  let participants: Participant[] = [];
  let ready = () => {};
  subscribed = new Promise((resolve) => {
    ready = resolve;
    setTimeout(resolve, REPLY_TIMEOUT_MS);
  });
  const open = await connectPresence(getClient(), next, {
    clientType: 'extension',
    onChange: (state) => {
      participants = state.participants;
      update({ online: listUsernames(participants, state.host), host: state.host });
    },
    onConnected: () => {
      ready();
      // Catches up after a reconnect.
      void chat.load();
      update({ problem: '' });
      // Catches up after a reconnect.
      if (live && port) void resync();
    },
    onError: fail,
  });
  // Before any waiting, so early requests aren't missed.
  const asker = connectRequests(open.channel, next);
  requests = asker;
  servePlayer(asker, tabPlayer);
  followMessages(getClient(), open.channel, next.code, (message) => chat.arrive(next.code, message), fail);
  offset = await measureClockOffset(getClient()).catch(() => 0);
  followPlayback(open.channel, next.userId, (state, own) => {
    if (!own) port?.postMessage({ type: 'apply', state: toVideo(state) });
  });
  live = next;
  channel = open.channel;
  if (port) void resync();

  const typist = connectTyping(open.channel, next, (names) => chat.setTyping(next.code, names), fail);
  chat.connectTyper(typist.setTyping);

  const source = async (): Promise<PositionSource> => ({
    requests: asker,
    membership: { ...next, host: status.host },
    participants,
    // This device can't ask itself.
    ownPosition: (await tabPlayer.getState())?.timestamp ?? null,
  });
  positionSource = source;

  // The database drops a second report, if the host's remote is also open.
  const stopChecks = scheduleStatusChecks(
    () => status.host === next.username,
    async () => checkPositions(getClient(), await source(), false),
    (error) => console.warn('Couch: the status check failed', error),
  );
  return {
    disconnect: async () => {
      stopChecks();
      chat.connectTyper(() => {});
      typist.stop();
      await open.disconnect();
    },
  };
}, fail);

const sync = () => void readRoom().then((saved) => {
  if (!saved) {
    chat.setRoom('');
    live = null;
    channel = null;
    positionSource = null;
    update({ code: '', online: [], host: '', problem: '' });
  }
  return connect(saved);
});

chrome.runtime.onConnect.addListener((incoming) => {
  if (incoming.name !== PORT_NAME) return;
  // Messages wait until the chosen tab is checked and the room is connected.
  let ready = readTab().then(async (tab) => {
    if (!tab || tab.id !== incoming.sender?.tab?.id) {
      incoming.postMessage({ type: 'stop' });
      return false;
    }
    port = incoming;
    await readRoom().then(connect);
    return true;
  });
  incoming.onMessage.addListener((message: FromTab) => {
    // Answers don't wait in line: someone is waiting for them.
    if (message.type === 'report') {
      if (port === incoming) tabPlayer.receive(message);
      return;
    }
    ready = ready.then(async (chosen) => {
      if (!chosen || !live) return chosen;
      if (message.type === 'volume') {
        shareVolume(message.volume);
        return chosen;
      }
      const tab = await readTab();
      const start = message.type === 'ready' && tab?.publish
        ? (live.username === status.host ? 'publish' : 'join')
        : undefined;
      if (message.type === 'ready' && tab?.publish) {
        await chrome.storage.session.set({ [TAB_KEY]: { ...tab, publish: false } });
      }
      void tabSync.handle(message, start);
      return chosen;
    });
  });
  incoming.onDisconnect.addListener(() => {
    if (port !== incoming) return;
    port = null;
    shareVolume(null);
  });
});

chrome.storage.session.onChanged.addListener((changes) => {
  const change = changes[TAB_KEY];
  if (change) {
    const ids = [change.oldValue, change.newValue].flatMap((tab) => (tab as SyncedTab | undefined)?.id ?? []);
    void paintIcon(...ids);
  }
  if (change && (change.newValue as SyncedTab | undefined)?.id !== port?.sender?.tab?.id) {
    port?.postMessage({ type: 'stop' });
    port = null;
    shareVolume(null);
  }
});

// A new page in the synced tab needs the script again. Allowed until it leaves the site.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  // Chrome drops a tab's own icon when it loads a new page.
  if (info.status) void paintIcon();
  if (info.status !== 'complete') return;
  void readTab().then(async (tab) => {
    if (tab?.id !== tabId) return;
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  }).catch(() => chrome.storage.session.remove(TAB_KEY));
});

chrome.storage.local.onChanged.addListener((changes) => {
  if ('couch-room' in changes) sync();
});
// Wakes the worker again if the browser stopped it, or after a failed attempt.
chrome.alarms.onAlarm.addListener(sync);
void chrome.alarms.create(ALARM, { periodInMinutes: 1 });
const readSource = () => {
  if (!positionSource) throw new Error('Still connecting. Try again.');
  return positionSource();
};
// White with red text, so it stands out on the red icon.
void chrome.action.setBadgeBackgroundColor({ color: '#FFFFFF' });
void chrome.action.setBadgeTextColor({ color: '#E50914' });
const showUnread = createUnreadBadge({
  setText: (text) => chrome.action.setBadgeText({ text }),
  readOwner: async () => (await chrome.storage.session.get(UNREAD_KEY))[UNREAD_KEY] as number | undefined,
  saveOwner: (tabId) => (tabId === null
    ? chrome.storage.session.remove(UNREAD_KEY)
    : chrome.storage.session.set({ [UNREAD_KEY]: tabId })),
});

servePanel(chat, {
  check: async () => checkPositions(getClient(), await readSource(), true),
  // The synced tab follows from the room's playback event, like everyone else.
  sync: async (username) => syncToFurthestBehind(getClient(), await readSource(), username),
  seek: async (seconds) => {
    const code = room();
    await setPlayback(getClient(), code, seconds);
    // This browser ignores its own playback events, so move the synced tab here.
    await tabSync.apply();
    await logPlaybackAction(getClient(), code, 'seek', seconds);
  },
}, showUnread);
/** Forgets a saved room that has expired, so the panel shows the lobby. */
async function checkRoom() {
  const saved = await readRoom();
  if (!saved) return;
  try {
    // Joining again posts no new message.
    const username = saved.username.slice(0, NAME_MAX_LENGTH).trim();
    await saveRoom(await joinRoom(getClient(), saved.code, { username, clientType: 'extension' }));
  } catch (error) {
    if ((error as { message?: string }).message === 'Room does not exist') await clearRoom();
  }
}

const inTab = async <T>(tabId: number, func: () => T) =>
  (await chrome.scripting.executeScript({ target: { tabId }, func }))[0]?.result as T;
const addScript = async (tabId: number, file: string) => {
  await chrome.scripting.executeScript({ target: { tabId }, files: [file] });
};

const toggle = createToggle({
  panelState: (tabId) => inTab(tabId, () => {
    const panel = document.querySelector('couch-panel');
    if (!panel) return 'none' as const;
    return panel.hasAttribute('data-hidden') ? 'hidden' as const : 'open' as const;
  }),
  runPanel: (tabId) => addScript(tabId, 'panel.js'),
  closePanel: async (tabId) => {
    await chrome.storage.session.remove(panelKey(tabId));
    await inTab(tabId, () => void document.querySelector('couch-panel')?.dispatchEvent(new Event('couch-close')));
  },
  runVideo: (tabId) => addScript(tabId, 'content.js'),
  readTab,
  saveTab: (tab) => (tab
    ? chrome.storage.session.set({ [TAB_KEY]: tab })
    : chrome.storage.session.remove(TAB_KEY)),
  setBlocked: (tabId, blocked) => {
    // Not '', which would hide the unread count on this tab.
    void chrome.action.setBadgeText({ tabId, text: blocked ? '!' : undefined });
    void chrome.action.setTitle({ tabId, title: blocked ? 'Couch can’t run on this page' : 'Show or hide Couch' });
  },
});

chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  void toggle(tab.id);
  void checkRoom();
});

chrome.runtime.onStartup.addListener(sync);
chrome.runtime.onInstalled.addListener(sync);
sync();
