import type { Membership } from '@couch/core';
import { Button, Lobby } from '@couch/ui';
import { Copy, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PanelReply, PanelRequest } from '../panel-messages';
import { readName, readRoom } from '../room-store';
import { readStatus, STATUS_KEY, type Status } from '../status';
import { PanelChat } from './PanelChat';

/** The lobby, or the room this browser is in. Follows changes made in the popup too. */
export function PanelRoom() {
  // `undefined` while storage is being read.
  const [room, setRoom] = useState<Membership | null>();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    const load = async () => {
      setName(await readName());
      setRoom(await readRoom());
    };
    const followRoom = (changes: Record<string, chrome.storage.StorageChange>) => {
      if ('couch-room' in changes) void load();
    };
    const followStatus = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (STATUS_KEY in changes) setStatus(changes[STATUS_KEY]!.newValue as Status);
    };
    chrome.storage.local.onChanged.addListener(followRoom);
    chrome.storage.session.onChanged.addListener(followStatus);
    void load();
    void readStatus().then(setStatus);
    return () => {
      chrome.storage.local.onChanged.removeListener(followRoom);
      chrome.storage.session.onChanged.removeListener(followStatus);
    };
  }, []);

  async function ask(request: PanelRequest) {
    setBusy(true);
    setError('');
    setNote('');
    try {
      const reply: PanelReply = await chrome.runtime.sendMessage(request);
      setError(reply.error ?? '');
    } catch {
      setError('Couch was updated. Reload this page.');
    } finally {
      setBusy(false);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNote('Room code copied.');
    } catch {
      setNote(`Couldn’t copy. Share the code ${code}.`);
    }
  }

  if (room === undefined) return null;
  if (room === null) {
    return (
      <div className="flex flex-col gap-3 overflow-auto p-3">
        <Lobby
          initialName={name} initialCode="" busy={busy} error={error}
          onEnter={(username, code) => void ask(code
            ? { type: 'room', action: 'join', username, code }
            : { type: 'room', action: 'create', username })}
        />
      </div>
    );
  }

  // A status left over from another room says nothing about this one.
  const live = status?.code === room.code ? status : null;
  const names = live?.online.map((user) => (user === live.host ? `${user} (host)` : user)).join(', ');

  return (
    <>
      <div className="flex items-center gap-2 border-b p-2">
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold">Room {room.code}</h1>
          <output className="block text-sm break-words text-muted-foreground">
            {live?.problem || names || 'Connecting...'}
          </output>
        </div>
        <Button
          variant="glass" size="icon" aria-label="Copy room code" title="Copy room code"
          onClick={() => void copyCode(room.code)}
        >
          <Copy aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" aria-label="Leave room" title="Leave room" disabled={busy}
          onClick={() => void ask({ type: 'room', action: 'leave' })}
        >
          <LogOut aria-hidden="true" />
        </Button>
      </div>
      <output className="px-3 pt-2 text-sm text-muted-foreground">{error || note}</output>
      <PanelChat key={room.code} room={room} />
    </>
  );
}
