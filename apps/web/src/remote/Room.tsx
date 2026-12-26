import { listUsernames, type Membership } from '@couch/core';
import { Button, Card, UserList } from '@couch/ui';
import { Link, LogOut, Timer } from 'lucide-react';
import { Chat } from './Chat';
import { Controls } from './Controls';
import { usePlayback } from './usePlayback';
import { useRoom } from './useRoom';

export function Room({ membership, onLeave }: { membership: Membership; onLeave: () => void }) {
  const { channel, connects, room, messages, typing, note, setNote, setTyping } = useRoom(membership);
  const devices = room.participants.map(({ id }) => id).join();
  const playback = usePlayback(membership, channel, `${connects}:${devices}`, room);

  const users = listUsernames(room.participants, room.host);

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
          variant="glass" size="icon" aria-label="Check playback times" title="Check playback times"
          disabled={!channel || playback.checking} onClick={() => void playback.checkTimes()}
        >
          <Timer aria-hidden="true" />
        </Button>
        <Button variant="glass" size="icon" aria-label="Copy invite link" title="Copy invite link" onClick={copyLink}>
          <Link aria-hidden="true" />
        </Button>
        <Button variant="glass" size="icon" aria-label="Leave room" title="Leave room" onClick={onLeave}>
          <LogOut aria-hidden="true" />
        </Button>
      </Card>
      <output className="text-sm text-muted-foreground">{note}</output>
      <Chat membership={membership} messages={messages} typing={typing} setTyping={setTyping}
        onSync={(username) => void playback.syncTo(username)}
      />
      <Controls playback={playback} />
    </>
  );
}
