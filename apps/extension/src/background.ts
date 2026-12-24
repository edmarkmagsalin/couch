import { connectPresence, listUsernames, type Membership } from '@couch/core';
import { getClient } from './client';
import { createConnector } from './connector';
import { readRoom } from './room-store';
import { writeStatus, type Status } from './status';

const ALARM = 'couch-reconnect';

let status: Status = { code: '', online: [], host: '', problem: '' };
const update = (change: Partial<Status>) => {
  status = { ...status, ...change };
  void writeStatus(status);
};
const fail = () => update({ problem: 'Connection problem. Retrying.' });

const connect = createConnector(async (room: Membership) => {
  update({ code: room.code, online: [], host: room.host, problem: '' });
  return connectPresence(getClient(), room, {
    clientType: 'extension',
    onChange: ({ participants, host }) => update({ online: listUsernames(participants, host), host }),
    onConnected: () => update({ problem: '' }),
    onError: fail,
  });
}, fail);

const sync = () => void readRoom().then(connect);

chrome.storage.local.onChanged.addListener((changes) => {
  if ('couch-room' in changes) sync();
});
// Wakes the worker again if the browser stopped it, or after a failed attempt.
chrome.alarms.onAlarm.addListener(sync);
void chrome.alarms.create(ALARM, { periodInMinutes: 1 });
chrome.runtime.onStartup.addListener(sync);
chrome.runtime.onInstalled.addListener(sync);
sync();
