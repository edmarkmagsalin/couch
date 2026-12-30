import type { Membership } from '@couch/core';
import { Button, cn, Lobby, UserList } from '@couch/ui';
import { Copy, Eraser, Link, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PanelReply, PanelRequest } from '../panel-messages';
import { readName, readRoom } from '../room-store';
import { readStatus, STATUS_KEY, type Status } from '../status';
import { useCleared } from './cleared';
import { PanelChat } from './PanelChat';
import { inviteCode, inviteLink, remoteLink } from './remote-link';
import { RoomQr } from './RoomQr';
import { tucked, type useTuck } from './tuck';
import type { Unread } from './unread';

const NOTE_MS = 3_000;

/** The lobby, or the room this browser is in. Follows changes made in other tabs too. */
export function PanelRoom({ wide: roomy, short, top, hidden, flying, onUnread, onInRoom }: {
  wide: boolean;
  /** Tucks the room row and emoji bar away. */
  short: boolean;
  /** Shows the room row together with the header. */
  top: ReturnType<typeof useTuck>;
  onInRoom: (inRoom: boolean) => void;
  hidden: boolean;
  flying: boolean;
  onUnread: (unread: Unread) => void;
}) {
  // `undefined` while storage is being read.
  const [room, setRoom] = useState<Membership | null>();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // An object, so the same note twice starts its time again.
  const [note, setNote] = useState({ text: '' });
  const [qr, setQr] = useState(false);
  const [latest, setLatest] = useState(0);
  const cleared = useCleared(room?.code ?? '');
  // A short panel has no height to spare for a column beside the chat.
  const wide = roomy && !short;

  useEffect(() => onInRoom(!!room), [!!room]);

  // A hidden panel can't show the modal, but the modal would still block the page.
  useEffect(() => {
    if (hidden) setQr(false);
  }, [hidden]);

  useEffect(() => {
    if (!note.text) return;
    const timer = setTimeout(() => setNote({ text: '' }), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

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
    setNote({ text: '' });
    setQr(false);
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
      setNote({ text: 'Room code copied.' });
    } catch {
      setNote({ text: `Couldn’t copy. Share the code ${code}.` });
    }
  }

  async function copyInvite(code: string) {
    try {
      await navigator.clipboard.writeText(inviteLink(location.href, code));
      setNote({ text: 'Room invite link copied.' });
    } catch {
      setNote({ text: `Couldn’t copy. Share the code ${code}.` });
    }
  }

  if (room === undefined) return null;
  if (room === null) {
    return (
      <div className="mx-auto flex w-full max-w-90 flex-col gap-3 overflow-auto p-3">
        <Lobby
          initialName={name} initialCode={inviteCode(location.href)} busy={busy} error={error}
          onEnter={(username, code) => void ask(code
            ? { type: 'room', action: 'join', username, code }
            : { type: 'room', action: 'create', username })}
        />
      </div>
    );
  }

  // A status left over from another room says nothing about this one.
  const live = status?.code === room.code ? status : null;

  // `null` until there is a web address to open.
  const link = remoteLink(import.meta.env.VITE_WEB_URL, room.username, room.code);

  return (
    <div className={cn('flex min-h-0 flex-1', wide ? 'flex-row' : 'flex-col')}>
      <div
        {...(short ? top.props : undefined)}
        className={cn(
          'flex flex-wrap items-center gap-2 p-2',
          wide ? 'w-52 shrink-0 content-start overflow-auto border-r' : 'border-b',
          short && cn('absolute inset-x-0 top-14 z-20', tucked(top.shown)),
        )}
      >
        <div className={cn('min-w-0', wide ? 'basis-full' : 'flex-1')}>
          <h1 className="font-semibold">Room {room.code}</h1>
          {live && !live.problem && live.online.length ? (
            <UserList users={live.online} host={live.host} />
          ) : (
            <output className="block text-sm wrap-break-word text-muted-foreground">{live?.problem || 'Connecting...'}</output>
          )}
        </div>
        <Button
          variant="glass" size="icon" className="size-8" aria-label="Copy room code" title="Copy room code"
          onClick={() => void copyCode(room.code)}
        >
          <Copy aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" className="size-8" aria-label="Copy room invite link" title="Copy room invite link"
          onClick={() => void copyInvite(room.code)}
        >
          <Link aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" className="size-8" aria-label="Clear chat on this device" title="Clear chat on this device"
          disabled={!latest} onClick={() => cleared.clear(latest)}
        >
          <Eraser aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" className="size-8" aria-label="Leave room" title="Leave room"
          disabled={busy} onClick={() => void ask({ type: 'room', action: 'leave' })}
        >
          <LogOut aria-hidden="true" />
        </Button>
      </div>
      {/* Outside the room row, which can be invisible. */}
      {qr && link && <RoomQr link={link} username={room.username} onClose={() => setQr(false)} />}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {error && <output className="px-3 pt-2 text-sm text-destructive">{error}</output>}
        {/* Floats over the chat, so it takes none of its height. */}
        {(note.text || cleared.canUndo) && (
          <div className="absolute inset-x-2 top-1 z-10 flex flex-col gap-2 rounded-lg border bg-background p-2 text-sm shadow-lg">
            {note.text && <output>{note.text}</output>}
            {cleared.canUndo && (
              <div className="flex items-center gap-2">
                <output className="flex-1">Chat cleared on this device.</output>
                <Button variant="glass" onClick={cleared.undo}>Undo</Button>
              </div>
            )}
          </div>
        )}
        <PanelChat
          key={room.code} room={room} short={short} since={cleared.since} hidden={hidden} flying={flying} onUnread={onUnread} onLatest={setLatest}
          onRemote={() => {
            setQr(!!link);
            setNote({ text: link ? '' : 'Remote isn’t set up yet.' });
          }}
        />
      </div>
    </div>
  );
}
