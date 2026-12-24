import { Button } from '@couch/ui';
import { MessageCircle } from 'lucide-react';
import type { Unread } from './unread';

/** What is left of a hidden panel. */
export function Bubble({ unread: { count, preview }, onClick }: { unread: Unread; onClick: () => void }) {
  return (
    <Button
      className="fixed right-4 bottom-4 max-w-65 shadow-2xl" title="Show panel (Alt+Shift+C)"
      aria-label={count ? `Show Couch, ${count} unread. ${preview}` : 'Show Couch'} onClick={onClick}
    >
      <MessageCircle aria-hidden="true" />
      <span className="truncate">{preview || 'Open couch'}</span>
      {count > 0 && (
        <span className="rounded-full bg-white px-1.5 text-xs font-bold text-primary">{count > 99 ? '99+' : count}</span>
      )}
    </Button>
  );
}
