import { after, listUsernames, type Membership } from '@couch/core';
import { Button, Card, UserList } from '@couch/ui';
import { Copy, Eraser, Link, LogOut, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Chat } from './Chat';
import { Controls } from './Controls';
import { useCleared } from './useCleared';
import { usePlayback } from './usePlayback';
import { useRoom } from './useRoom';

const NOTE_MS = 3_000;

export function Room({ membership, onLeave }: { membership: Membership; onLeave: () => void }) {
  const { channel, connects, room, messages, typing, note, setTyping } = useRoom(membership);
  const devices = room.participants.map(({ id }) => id).join();
  const playback = usePlayback(membership, channel, `${connects}:${devices}`, room);

  const users = listUsernames(room.participants, room.host);

  // An object, so the same note twice starts its time again.
  const [copied, setCopied] = useState({ text: '' });
  const cleared = useCleared(membership.code);
  const shown = after(messages, cleared.since);
  const latest = shown.at(-1)?.time ?? 0;

  useEffect(() => {
    if (!copied.text) return;
    const timer = setTimeout(() => setCopied({ text: '' }), NOTE_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied({ text: done });
    } catch {
      setCopied({ text: `Couldn’t copy. Share the code ${membership.code}.` });
    }
  }

  return (
    <>
      {/* Above the chat card, so the user list isn't painted under it. */}
      <Card className="relative z-10 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold">Room {membership.code}</h1>
          {users.length ? (
            <UserList users={users} host={room.host ?? ''} />
          ) : (
            <output className="block text-sm text-muted-foreground">Connecting...</output>
          )}
        </div>
        <Button
          variant="glass" size="icon" className="size-9" aria-label="Check playback times" title="Check playback times"
          disabled={!channel || playback.checking} onClick={() => void playback.checkTimes()}
        >
          <Timer aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" className="size-9" aria-label="Copy room code" title="Copy room code"
          onClick={() => void copy(membership.code, 'Room code copied.')}
        >
          <Copy aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" className="size-9" aria-label="Copy invite link" title="Copy invite link"
          onClick={() => void copy(`${location.origin}/remote?roomCode=${membership.code}`, 'Invite link copied.')}
        >
          <Link aria-hidden="true" />
        </Button>
        <Button
          variant="glass" size="icon" className="size-9" aria-label="Clear chat on this device" title="Clear chat on this device"
          disabled={!latest} onClick={() => cleared.clear(latest)}
        >
          <Eraser aria-hidden="true" />
        </Button>
        <Button variant="glass" size="icon" className="size-9" aria-label="Leave room" title="Leave room" onClick={onLeave}>
          <LogOut aria-hidden="true" />
        </Button>
      </Card>
      <output className="text-sm text-muted-foreground">{note}</output>
      <div className="relative">
        {/* Floats over the chat, so it takes none of its height. */}
        {(copied.text || cleared.canUndo) && (
          <div className="absolute inset-x-2 top-2 z-10 flex flex-col gap-2 rounded-lg border bg-background p-2 text-sm shadow-lg">
            {copied.text && <output>{copied.text}</output>}
            {cleared.canUndo && (
              <div className="flex items-center gap-2">
                <output className="flex-1">Chat cleared on this device.</output>
                <Button variant="glass" onClick={cleared.undo}>Undo</Button>
              </div>
            )}
          </div>
        )}
        <Chat membership={membership} messages={shown} typing={typing} setTyping={setTyping}
          onSync={(username) => void playback.syncTo(username)}
        />
      </div>
      <Controls playback={playback} />
    </>
  );
}
