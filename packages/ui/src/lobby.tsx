import { isRoomCode } from '@couch/core';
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
  const [name, setName] = useState(initialName);
  const [code, setCode] = useState(initialCode);
  const [problem, setProblem] = useState('');

  function enter(room?: string) {
    if (!name.trim()) return setProblem('Enter your name first.');
    if (room !== undefined && !isRoomCode(room)) return setProblem('A room code has 6 letters or numbers.');
    setProblem('');
    onEnter(name.trim(), room);
  }

  return (
    <>
      <Card className="flex flex-col gap-2">
        <h1 className="font-semibold">Your name</h1>
        <Input
          aria-label="Your name" placeholder="Name" autoComplete="nickname" maxLength={80}
          value={name} onChange={(event) => setName(event.target.value)}
        />
        <Button disabled={busy} onClick={() => enter()}>
          <Plus aria-hidden="true" />Create room
        </Button>
      </Card>
      <Card>
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            enter(code.trim().toLowerCase());
          }}
        >
          <h2 className="font-semibold">Have a code?</h2>
          <div className="flex gap-2">
            <Input
              aria-label="Room code" placeholder="Room code" autoCapitalize="none" autoComplete="off" maxLength={6}
              value={code} onChange={(event) => setCode(event.target.value)}
            />
            <Button type="submit" variant="glass" disabled={busy}>
              <LogIn aria-hidden="true" />Join
            </Button>
          </div>
        </form>
      </Card>
      <output className="text-sm text-destructive">{problem || error}</output>
    </>
  );
}
