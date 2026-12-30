import { Button, cn } from '@couch/ui';
import { MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { tabAt, tabTop, type Point, type Screen, type Tab } from './size';
import type { Unread } from './unread';

/** Less than this is a click, not a drag. */
const PULL = 5;
const IDLE_MS = 3000;

interface EdgeTabProps {
  unread: Unread;
  tab: Tab | null;
  screen: Screen;
  onMove: (tab: Tab) => void;
  onClick: () => void;
}

/** What is left of a closed panel. It fades when idle, and drags to either side. */
export function EdgeTab({ unread: { count, preview }, tab, screen, onMove, onClick }: EdgeTabProps) {
  const [dragged, setDragged] = useState<(Point & { side: Tab['side'] }) | null>(null);
  const [faded, setFaded] = useState(false);
  const timer = useRef<number>(undefined);
  const hovered = useRef(false);
  const dragging = useRef(false);
  const moved = useRef(false);
  // Just closed (this has just appeared) or just pinned: leaving doesn't fade it before then.
  const heldUntil = useRef(Date.now() + IDLE_MS);
  const side = dragged?.side ?? tab?.side ?? 'right';

  /** Solid now. Fades after a while, unless it is to `stay`. */
  function wake(stay = false) {
    window.clearTimeout(timer.current);
    setFaded(false);
    if (!stay) timer.current = window.setTimeout(() => setFaded(true), IDLE_MS);
  }

  // Also on each new message.
  useEffect(() => {
    wake(hovered.current);
    return () => window.clearTimeout(timer.current);
  }, [count]);

  function leave() {
    hovered.current = false;
    if (dragging.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFaded(true), Math.max(0, heldUntil.current - Date.now()));
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    moved.current = false;
    if (event.button) return;
    const button = event.currentTarget;
    const box = button.getBoundingClientRect();
    const { clientX, clientY } = event;
    let next: Tab | null = null;
    dragging.current = true;
    wake(true);
    button.setPointerCapture(event.pointerId);
    button.onpointermove = (move) => {
      const dx = move.clientX - clientX;
      const dy = move.clientY - clientY;
      if (!moved.current && Math.hypot(dx, dy) < PULL) return;
      moved.current = true;
      next = tabAt({ x: move.clientX, y: box.top + dy }, screen);
      setDragged({ x: box.left + dx, y: next.y, side: next.side });
    };
    button.onlostpointercapture = () => {
      button.onpointermove = button.onlostpointercapture = null;
      dragging.current = false;
      setDragged(null);
      if (next) heldUntil.current = Date.now() + IDLE_MS;
      wake();
      if (next) onMove(next);
    };
  }

  return (
    <Button
      className={cn(
        'fixed h-13 w-8.5 touch-none rounded-none px-0 shadow-2xl transition-colors select-none',
        side === 'left' ? 'rounded-r-2xl' : 'rounded-l-2xl',
        faded && 'shadow-none not-focus-visible:border-transparent not-focus-visible:bg-primary/10 not-focus-visible:[&_svg]:opacity-10',
      )}
      style={{
        left: dragged ? dragged.x : side === 'left' ? 0 : undefined,
        right: !dragged && side === 'right' ? 0 : undefined,
        top: dragged ? dragged.y : tab ? tabTop(tab.y, screen) : undefined,
        bottom: dragged || tab ? undefined : 80,
      }}
      title="Show panel (Alt+Shift+C), or drag to move"
      aria-label={count ? `Show Couch, ${count} unread. ${preview}` : 'Show Couch'}
      onPointerDown={start}
      onPointerEnter={() => {
        hovered.current = true;
        wake(true);
      }}
      onPointerLeave={leave}
      // The click that ends a drag doesn't open the panel. Keyboard clicks have no detail.
      onClick={(event) => (moved.current && event.detail ? undefined : onClick())}
    >
      <MessageCircle aria-hidden="true" />
      {count > 0 && (
        <span
          className={cn(
            'absolute -top-2 rounded-full border border-primary bg-white px-1.5 text-xs font-bold text-primary',
            side === 'left' ? 'left-5' : 'right-5',
          )}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Button>
  );
}
