import { REACTIONS } from '@couch/core';
import { useEffect, useRef } from 'react';
import { Button } from './components/button';

/** One row that scrolls sideways, so it never pushes the chat off a small screen. */
export function EmojiBar({ onPick }: { onPick: (emoji: string) => void }) {
  const row = useRef<HTMLDivElement>(null);

  // A mouse wheel only turns up and down. Not passive, so the page doesn't scroll too.
  useEffect(() => {
    const element = row.current!;
    const scroll = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      element.scrollLeft += event.deltaY;
    };
    element.addEventListener('wheel', scroll, { passive: false });
    return () => element.removeEventListener('wheel', scroll);
  }, []);

  return (
    <div ref={row} className="flex min-w-0 flex-1 overflow-x-auto overscroll-contain [scrollbar-width:none]">
      {REACTIONS.map((emoji) => (
        <Button
          key={emoji} variant="ghost" size="icon" className="size-8 shrink-0 text-lg" aria-label={`React with ${emoji}`}
          onClick={() => onPick(emoji)}
        >
          {emoji}
        </Button>
      ))}
    </div>
  );
}
