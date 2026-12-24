import { connectPresence, listUsernames, type Membership, type RoomState } from '@couch/core';
import { Button, Card } from '@couch/ui';
import { Link, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getClient } from './client';

// Connects and disconnects run in turn, so a channel is never reused while closing.
let queue: Promise<unknown> = Promise.resolve();

export function Room({ membership, onLeave }: { membership: Membership; onLeave: () => void }) {
  const [room, setRoom] = useState<RoomState>({ participants: [], host: membership.host });
  const [note, setNote] = useState('Connecting...');

  useEffect(() => {
    let active = true;
    const connection = queue.then(async () => {
      if (!active) return null;
      return connectPresence(getClient(), membership, {
        clientType: 'remote',
        onChange: (state) => {
          if (active) setRoom(state);
        },
        onConnected: () => {
          if (active) setNote('');
        },
        onError: () => {
          if (active) setNote('Connection problem. Reload if it doesn’t recover.');
        },
      });
    }).catch(() => {
      if (active) setNote('Couldn’t connect. Reload to try again.');
      return null;
    });
    queue = connection;

    return () => {
      active = false;
      queue = connection.then((open) => open?.disconnect()).catch(() => {});
    };
  }, [membership]);

  const names = listUsernames(room.participants, room.host)
    .map((name) => (name === room.host ? `${name} (host)` : name));

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/remote?roomCode=${membership.code}`);
      setNote('Invite link copied.');
    } catch {
      setNote(`Couldn’t copy. Share the code ${membership.code}.`);
    }
  }

  return (
    <>
      <Card className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold">Room {membership.code}</h1>
          <p className="text-sm break-words text-muted-foreground">{names.join(', ')}</p>
        </div>
        <Button variant="glass" size="icon" aria-label="Copy invite link" title="Copy invite link" onClick={copyLink}>
          <Link aria-hidden="true" />
        </Button>
        <Button variant="glass" size="icon" aria-label="Leave room" title="Leave room" onClick={onLeave}>
          <LogOut aria-hidden="true" />
        </Button>
      </Card>
      <output className="text-sm text-muted-foreground">{note}</output>
    </>
  );
}
