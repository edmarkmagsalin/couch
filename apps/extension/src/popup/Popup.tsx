import { createCouchClient, createRoom, joinRoom, leaveRoom, type Membership } from '@couch/core';
import { Button, Card, Lobby, ThemeToggle } from '@couch/ui';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LogOut, MonitorPlay } from 'lucide-react';
import { useEffect, useState } from 'react';
import { clearRoom, readName, readRoom, saveRoom } from '../room-store';
import { chromeStorage } from '../storage';

let client: SupabaseClient | undefined;
const getClient = () => (client ??= createCouchClient({
  url: import.meta.env.VITE_SUPABASE_URL,
  publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}, chromeStorage));

const messageOf = (error: unknown) =>
  (error as { message?: string } | null)?.message || 'Something went wrong. Try again.';

const options = (username: string) => ({ username, clientType: 'extension' as const });

export function Popup() {
  // `undefined` while storage is being read.
  const [room, setRoom] = useState<Membership | null>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
