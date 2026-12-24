import {
  connectPresence, connectRequests, currentPosition, fetchPlayback, followPlayback, listUsernames,
  logMediaChange, logPlaybackAction, measureClockOffset, publishVolume, servePlayer, setPlayback,
  type Membership, type PlaybackState,
} from '@couch/core';
import { getClient } from './client';
import { createConnector } from './connector';
import { PORT_NAME, TAB_KEY, type FromTab, type SyncedTab, type VideoState } from './messages';
import { readRoom } from './room-store';
import { writeStatus, type Status } from './status';
import { createTabPlayer } from './tab-player';
import { createTabSync } from './tab-sync';

const ALARM = 'couch-reconnect';

let status: Status = { code: '', online: [], host: '', problem: '' };
const update = (change: Partial<Status>) => {
  status = { ...status, ...change };
  void writeStatus(status);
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
  setPlayback: (timestamp, state) => setPlayback(getClient(), room(), timestamp, state),
  logAction: (action, timestamp) => logPlaybackAction(getClient(), room(), action, timestamp),
  logMedia: (title) => logMediaChange(getClient(), room(), title),
  send: (message) => port?.postMessage(message),
  onError: fail,
});

const readTab = async () =>
  (await chrome.storage.session.get(TAB_KEY))[TAB_KEY] as SyncedTab | undefined;

const connect = createConnector(async (next: Membership) => {
  live = null;
  channel = null;
  update({ code: next.code, online: [], host: next.host, problem: '' });
  const open = await connectPresence(getClient(), next, {
    clientType: 'extension',
    onChange: ({ participants, host }) => update({ online: listUsernames(participants, host), host }),
    onConnected: () => {
      update({ problem: '' });
      // Catches up after a reconnect.
      if (live && port) void tabSync.apply();
    },
    onError: fail,
  });
  // Before any waiting, so early requests aren't missed.
  servePlayer(connectRequests(open.channel, next), tabPlayer);
  offset = await measureClockOffset(getClient()).catch(() => 0);
  followPlayback(open.channel, next.userId, (state, own) => {
    if (!own) port?.postMessage({ type: 'apply', state: toVideo(state) });
  });
  live = next;
  channel = open.channel;
  if (port) void tabSync.apply();
  return open;
}, fail);

const sync = () => void readRoom().then((saved) => {
  if (!saved) {
    live = null;
    channel = null;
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
      const publish = message.type === 'ready' && !!tab?.publish && live.username === status.host;
      if (message.type === 'ready' && tab?.publish) {
        await chrome.storage.session.set({ [TAB_KEY]: { ...tab, publish: false } });
      }
      void tabSync.handle(message, publish);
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
  if (change && (change.newValue as SyncedTab | undefined)?.id !== port?.sender?.tab?.id) {
    port?.postMessage({ type: 'stop' });
    port = null;
    shareVolume(null);
  }
});

// A new page in the synced tab needs the script again. Allowed until it leaves the site.
chrome.tabs.onUpdated.addListener((tabId, info) => {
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
chrome.runtime.onStartup.addListener(sync);
chrome.runtime.onInstalled.addListener(sync);
sync();
