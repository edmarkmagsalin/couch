import { Button } from '@couch/ui';
import { MessageCircle } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { anchorAt, anchorStyle, type Anchor, type Screen } from './size';
import type { Unread } from './unread';

/** Less than this is a click, not a drag. */
const PULL = 5;

interface BubbleProps {
  unread: Unread;
  anchor: Anchor | null;
  screen: Screen;
  onMove: (anchor: Anchor) => void;
  onClick: () => void;
}

/** What is left of a hidden panel. Drag it out of the way of the page. */
export function Bubble({ unread: { count, preview }, anchor, screen, onMove, onClick }: BubbleProps) {
  const [dragged, setDragged] = useState<Anchor | null>(null);
  const moved = useRef(false);
  const at = dragged ?? anchor;

  function start(event: PointerEvent<HTMLButtonElement>) {
    moved.current = false;
    if (event.button) return;
    const bubble = event.currentTarget;
    const box = bubble.getBoundingClientRect();
    const { clientX, clientY } = event;
    let next: Anchor | null = null;
    bubble.setPointerCapture(event.pointerId);
    bubble.onpointermove = (move) => {
      const dx = move.clientX - clientX;
      const dy = move.clientY - clientY;
      if (!moved.current && Math.hypot(dx, dy) < PULL) return;
      moved.current = true;
      next = anchorAt({ x: box.left + dx, y: box.top + dy }, box, screen);
      setDragged(next);
    };
    bubble.onlostpointercapture = () => {
      bubble.onpointermove = bubble.onlostpointercapture = null;
      setDragged(null);
      if (next) onMove(next);
    };
  }

  return (
    <Button
      className="fixed right-4 bottom-4 max-w-65 touch-none shadow-2xl select-none"
      style={at ? anchorStyle(at, screen) : undefined}
      title="Show panel (Alt+Shift+C), or drag to move"
      aria-label={count ? `Show Couch, ${count} unread. ${preview}` : 'Show Couch'}
      onPointerDown={start}
      // The click that ends a drag doesn't open the panel. Keyboard clicks have no detail.
      onClick={(event) => (moved.current && event.detail ? undefined : onClick())}
    >
      <MessageCircle aria-hidden="true" />
      <span className="truncate">{preview || 'Open couch'}</span>
      {count > 0 && (
        <span className="rounded-full bg-white px-1.5 text-xs font-bold text-primary">{count > 99 ? '99+' : count}</span>
      )}
    </Button>
  );
}
