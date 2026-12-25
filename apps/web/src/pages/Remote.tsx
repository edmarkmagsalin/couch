import {
  createRoom, isRoomCode, joinRoom, leaveRoom, NAME_MAX_LENGTH, type Membership,
} from '@couch/core';
import { Lobby } from '@couch/ui';
import { useEffect, useRef, useState } from 'react';
import { getClient } from '../remote/client';
import { Room } from '../remote/Room';
import { readSaved, save } from '../remote/saved';

const messageOf = (error: unknown) =>
  (error as { message?: string } | null)?.message || 'Something went wrong. Try again.';

export function Remote() {
  const [saved] = useState(readSaved);
  // Same parameters as v1.18, so its links and QR codes keep working.
  const [link] = useState(() => {
    const params = new URLSearchParams(globalThis.location?.search);
    const code = params.get('roomCode')?.trim().toLowerCase() ?? '';
    return {
      code: isRoomCode(code) ? code : '',
      username: params.get('username')?.trim().slice(0, NAME_MAX_LENGTH) ?? '',
    };
  });
  const [membership, setMembership] = useState<Membership | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const restored = useRef(false);

  async function enter(username: string, code?: string) {
    setBusy(true);
    setError('');
    try {
      const options = { username, clientType: 'remote' as const };
      const joined = code
        ? await joinRoom(getClient(), code, options)
        : await createRoom(getClient(), options);
      save({ username: joined.username, code: joined.code });
      setMembership(joined);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  // Joins from a link with a name, or returns to the same room after a reload.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const username = (link.username || saved.username).slice(0, NAME_MAX_LENGTH).trim();
    const code = link.code || saved.code;
    if (username && code && (link.username || code === saved.code)) void enter(username, code);
  });

  async function leave(current: Membership) {
    setMembership(null);
    save({ username: current.username, code: '' });
    try {
      await leaveRoom(getClient(), current);
    } catch (problem) {
      setError(messageOf(problem));
    }
  }

  if (membership) return <Room membership={membership} onLeave={() => void leave(membership)} />;

  return (
    <Lobby
      initialName={link.username || readSaved().username}
      initialCode={link.code}
      busy={busy}
      error={error}
      onEnter={(username, code) => void enter(username, code)}
    />
  );
}
