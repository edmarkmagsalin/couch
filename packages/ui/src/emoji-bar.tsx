import { REACTIONS } from '@couch/core';
import { useEffect, useRef, type RefObject } from 'react';
import { Button } from './components/button';

/** A mouse wheel only turns up and down. */
export function useSidewaysWheel(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current!;
    // Not passive, so the page doesn't scroll too.
    const scroll = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      element.scrollLeft += event.deltaY;
    };
    element.addEventListener('wheel', scroll, { passive: false });
    return () => element.removeEventListener('wheel', scroll);
  }, []);
}

/** One row that scrolls sideways, so it never pushes the chat off a small screen. */
export function EmojiBar({ onPick }: { onPick: (emoji: string) => void }) {
  const row = useRef<HTMLDivElement>(null);

  useSidewaysWheel(row);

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
