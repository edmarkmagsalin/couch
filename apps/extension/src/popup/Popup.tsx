import { createRoom, joinRoom, leaveRoom, type Membership } from '@couch/core';
import { Button, Card, Lobby, ThemeToggle } from '@couch/ui';
import { LogOut, MonitorPlay } from 'lucide-react';
import { useEffect, useState } from 'react';
import { clearRoom, readName, readRoom, saveRoom } from '../room-store';
import { getClient } from '../client';
import { readStatus, STATUS_KEY, type Status } from '../status';

const messageOf = (error: unknown) =>
  (error as { message?: string } | null)?.message || 'Something went wrong. Try again.';

const options = (username: string) => ({ username, clientType: 'extension' as const });

export function Popup() {
  // `undefined` while storage is being read.
  const [room, setRoom] = useState<Membership | null>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<Status | null>(null);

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

  async function testVideo() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab!.id! }, files: ['content.js'] });
      window.close();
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
          <ThemeToggle />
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
                  return null;
                })}
              >
                <LogOut aria-hidden="true" />
              </Button>
            </Card>
            <output className="text-sm text-destructive">{error}</output>
          </>
        )}
        <Button variant="glass" onClick={() => void testVideo()}>
          <MonitorPlay aria-hidden="true" />Video test on this tab
        </Button>
      </div>
    </>
  );
}
