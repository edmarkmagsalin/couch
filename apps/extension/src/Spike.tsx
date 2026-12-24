import { formatTimestamp } from '@couch/core';
import { Button, Card, ThemeToggle, type ThemeTarget } from '@couch/ui';
import { useEffect, useRef, useState } from 'react';
import { watchVideo } from './video';

/** Temporary panel to try the video controls. Phase 13 replaces it. */
export function Spike({ host, onClose }: { host: ThemeTarget; onClose: () => void }) {
  const video = useRef<ReturnType<typeof watchVideo>>(null);
  const [state, setState] = useState<{ status: string; timestamp: number } | null>(null);
  const [last, setLast] = useState('Nothing yet');

  useEffect(() => {
    const watcher = watchVideo({
      onAction: (action, timestamp) => setLast(`You: ${action} at ${formatTimestamp(timestamp)}`),
      onMedia: (title) => setLast(`Video: ${title}`),
    });
    video.current = watcher;
    const timer = setInterval(() => setState(watcher.getState()), 500);
    return () => {
      clearInterval(timer);
      watcher.stop();
    };
  }, []);

  const apply = (status: 'playing' | 'paused', skip = 0) => {
    if (state) video.current?.apply({ status, timestamp: Math.max(0, state.timestamp + skip) });
  };

  return (
    <Card className="fixed top-4 right-4 flex w-80 flex-col gap-2 bg-popover shadow-xl">
      <div className="flex items-center justify-between">
        <strong className="text-primary">couch video test</strong>
        <ThemeToggle target={host} />
      </div>
      <output>{state ? `${state.status}, ${formatTimestamp(state.timestamp)}` : 'No video found'}</output>
      <output className="text-sm text-muted-foreground">{last}</output>
      <div className="flex gap-2">
        <Button className="flex-1" disabled={!state} onClick={() => apply('playing')}>Play</Button>
        <Button className="flex-1" variant="glass" disabled={!state} onClick={() => apply('paused')}>Pause</Button>
        <Button variant="glass" disabled={!state} onClick={() => apply(state?.status === 'playing' ? 'playing' : 'paused', 10)}>+10s</Button>
      </div>
      <Button variant="ghost" onClick={onClose}>Close</Button>
    </Card>
  );
}
