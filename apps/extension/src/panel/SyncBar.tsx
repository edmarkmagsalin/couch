import type { ChatMessage } from '@couch/core';
import { Button } from '@couch/ui';
import { RefreshCw, Timer } from 'lucide-react';
import { syncStatus } from './sync-status';

interface SyncBarProps {
  messages: ChatMessage[];
  username: string;
  busy: boolean;
  problem: string;
  onCheck: () => void;
  onSync: (username: string) => void;
}

export function SyncBar({ messages, username, busy, problem, onCheck, onSync }: SyncBarProps) {
  const { text, target, checkedAt } = syncStatus(messages, username);
  const time = checkedAt === null
    ? ''
    : new Date(checkedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <output className="min-w-0 flex-1 text-sm break-words">
        {problem ? <span className="text-destructive">{problem}</span> : text}
        {!problem && time && <span className="block text-xs text-muted-foreground">Checked {time}</span>}
      </output>
      {target && (
        <Button disabled={busy} onClick={() => onSync(target)}>
          <RefreshCw aria-hidden="true" />Sync
        </Button>
      )}
      <Button
        variant="glass" size="icon" className="size-8" disabled={busy} aria-label="Check playback times" title="Check playback times"
        onClick={onCheck}
      >
        <Timer aria-hidden="true" />
      </Button>
    </div>
  );
}
