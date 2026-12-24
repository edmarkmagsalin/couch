import { createRoom, joinRoom, leaveRoom, type Membership } from '@couch/core';
import { Button, Card, Lobby, ThemeToggle, type ThemeStorage } from '@couch/ui';
import { LogOut, MonitorPause, MonitorPlay, PanelRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TAB_KEY, type SyncedTab } from '../messages';
import { clearRoom, readName, readRoom, saveRoom } from '../room-store';
import { getClient } from '../client';
import { readStatus, STATUS_KEY, type Status } from '../status';

const messageOf = (error: unknown) =>
  (error as { message?: string } | null)?.message || 'Something went wrong. Try again.';

const options = (username: string) => ({ username, clientType: 'extension' as const });

export function Popup({ themeStorage }: { themeStorage: ThemeStorage }) {
  // `undefined` while storage is being read.
  const [room, setRoom] = useState<Membership | null>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [synced, setSynced] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<number | null>(null);

  useEffect(() => {
    void chrome.storage.session.get(TAB_KEY).then((stored) => {
      setSynced((stored[TAB_KEY] as SyncedTab | undefined)?.id ?? null);
    });
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => setActiveTab(tab?.id ?? null));
  }, []);

  useEffect(() => {
    void readStatus().then(setStatus);
    const follow = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (STATUS_KEY in changes) setStatus(changes[STATUS_KEY]!.newValue as Status);
    };
    chrome.storage.session.onChanged.addListener(follow);
    return () => chrome.storage.session.onChanged.removeListener(follow);
  }, []);

  useEffect(() => {
    void (async () => {
      setName(await readName());
      const saved = await readRoom();
      setRoom(saved);
      if (!saved) return;
      try {
        // Checks the room still exists. Joining again posts no new message.
        const current = await joinRoom(getClient(), saved.code, options(saved.username));
        await saveRoom(current);
        setRoom(current);
      } catch (problem) {
        setError(messageOf(problem));
        if (messageOf(problem) === 'Room does not exist') {
          await clearRoom();
          setRoom(null);
        }
      }
    })();
  }, []);

  async function run(action: () => Promise<Membership | null>) {
    setBusy(true);
    setError('');
    try {
      const next = await action();
      if (next) await saveRoom(next);
      else await clearRoom();
      setName((current) => next?.username ?? room?.username ?? current);
      setRoom(next);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  const enter = (username: string, code?: string) => void run(() => (code
    ? joinRoom(getClient(), code, options(username))
    : createRoom(getClient(), options(username))));

  const syncingThis = synced !== null && synced === activeTab;

  async function toggleSync() {
    setError('');
    if (syncingThis || activeTab === null) {
      await chrome.storage.session.remove(TAB_KEY);
      return setSynced(null);
    }
    await chrome.storage.session.set({ [TAB_KEY]: { id: activeTab, publish: true } });
    try {
      await chrome.scripting.executeScript({ target: { tabId: activeTab }, files: ['content.js'] });
      setSynced(activeTab);
    } catch {
      await chrome.storage.session.remove(TAB_KEY);
      setSynced(null);
      setError('This page doesn’t allow extensions.');
    }
  }

  async function togglePanel() {
    setError('');
    try {
      if (activeTab === null) throw new Error('No tab');
      await chrome.scripting.executeScript({ target: { tabId: activeTab }, files: ['panel.js'] });
    } catch {
      setError('This page doesn’t allow extensions.');
    }
  }

  // A status left over from another room says nothing about this one.
  const live = status && status.code === room?.code ? status : null;
  const names = live?.online.map((name) => (name === live.host ? `${name} (host)` : name)).join(', ');

  return (
    <>
      <div aria-hidden="true" className="backdrop-glow opacity-90" />
      <div className="flex flex-col gap-3 p-3">
        <header className="flex items-center justify-between">
          <strong className="text-xl text-primary">couch</strong>
          <ThemeToggle storage={themeStorage} />
        </header>
        {room === null && <Lobby initialName={name} initialCode="" busy={busy} error={error} onEnter={enter} />}
        {room && (
          <>
            <Card className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h1 className="font-semibold select-all">Room {room.code}</h1>
                <p className="text-sm break-words text-muted-foreground">You are {room.username}</p>
                <output className="text-sm break-words text-muted-foreground">
                  {live?.problem || (names ? `Online: ${names}` : 'Connecting...')}
                </output>
              </div>
              <Button
                variant="glass" size="icon" aria-label="Leave room" title="Leave room" disabled={busy}
                onClick={() => void run(async () => {
                  await leaveRoom(getClient(), room);
                  await chrome.storage.session.remove(TAB_KEY);
                  setSynced(null);
                  return null;
                })}
              >
                <LogOut aria-hidden="true" />
              </Button>
            </Card>
            <Button variant={syncingThis ? 'glass' : 'default'} onClick={() => void toggleSync()}>
              {syncingThis ? <MonitorPause aria-hidden="true" /> : <MonitorPlay aria-hidden="true" />}
              {syncingThis ? 'Stop syncing this tab' : 'Sync this tab'}
            </Button>
            <Button variant="glass" onClick={() => void togglePanel()}>
              <PanelRight aria-hidden="true" />Show or hide panel
            </Button>
            <output className="text-sm text-destructive">{error}</output>
          </>
        )}
      </div>
    </>
  );
}
