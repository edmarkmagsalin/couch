import { isRoomCode, NAME_MAX_LENGTH } from '@couch/core';
import { LogIn, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from './components/button';
import { Card } from './components/card';
import { Input } from './components/input';

interface LobbyProps {
  initialName: string;
  initialCode: string;
  busy: boolean;
  error: string;
  /** No code means create a room. */
  onEnter: (username: string, code?: string) => void;
}

export function Lobby({ initialName, initialCode, busy, error, onEnter }: LobbyProps) {
  const [name, setName] = useState(initialName.slice(0, NAME_MAX_LENGTH));
  const [code, setCode] = useState(initialCode);
  const [problem, setProblem] = useState('');

  const joining = code.trim() !== '';

  function enter() {
    const room = joining ? code.trim().toLowerCase() : undefined;
    if (!name.trim()) return;
    if (room !== undefined && !isRoomCode(room)) return setProblem('A room code has 6 letters or numbers.');
    setProblem('');
    onEnter(name.trim(), room);
  }

  return (
    <>
      <Card>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            enter();
          }}
        >
          <div className="flex gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1 font-semibold">
              Your name
              <Input
                placeholder="Name" autoComplete="nickname" maxLength={NAME_MAX_LENGTH} className="font-normal"
                value={name} onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="flex w-28 shrink-0 flex-col gap-1 font-semibold">
              Room code
              <Input
                placeholder="Code" autoCapitalize="none" autoComplete="off" maxLength={6} className="font-normal"
                value={code} onChange={(event) => setCode(event.target.value)}
              />
            </label>
          </div>
          <Button type="submit" disabled={busy || !name.trim()}>
            {joining ? <LogIn aria-hidden="true" /> : <Plus aria-hidden="true" />}
            {joining ? 'Join room' : 'Create room'}
          </Button>
        </form>
      </Card>
      <output className="text-sm text-destructive">{problem || error}</output>
    </>
  );
}
