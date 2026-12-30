import { REACTIONS } from '@couch/core';
import { Smile } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Button } from './components/button';
import { useSidewaysWheel } from './emoji-bar';

/** Six emoji and half of the next, so it reads as scrollable. */
const WIDTH = 238;
const GAP = 46;

/** A smiley that opens the emoji over the chat, so the chat keeps its height. */
export function ReactionPicker({ mine, onPick }: {
  /** This person’s reaction now. */
  mine?: string;
  /** `null` removes it. */
  onPick: (emoji: string | null) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const unfollow = useRef<() => void>(undefined);
  useSidewaysWheel(list);

  function place(popover: HTMLDivElement) {
    const box = button.current!.getBoundingClientRect();
    // Above the button unless there is no room, and always on screen.
    const left = Math.min(box.left + box.width / 2 - WIDTH / 2, window.innerWidth - WIDTH - 8);
    popover.style.left = `${Math.max(8, left)}px`;
    popover.style.top = `${box.top > GAP + 8 ? box.top - GAP : box.bottom + 4}px`;
    // It doesn't move with the chat, so scrolling the chat closes it.
    const log = button.current!.closest('[data-chat-log]');
    const close = (event: Event) => {
      if (event.target !== popover) popover.hidePopover();
    };
    log?.addEventListener('scroll', close, true);
    unfollow.current = () => log?.removeEventListener('scroll', close, true);
  }

  return (
    <>
      <Button
        ref={button} variant="ghost" size="icon" className="size-7 [&_svg]:size-4"
        aria-label="Add reaction" title="Add reaction" popoverTarget={id}
      >
        <Smile aria-hidden="true" />
      </Button>
      <div
        ref={list} id={id} popover="auto"
        className="fixed inset-auto m-0 w-[238px] gap-1 overflow-x-auto overflow-y-hidden overscroll-contain rounded-full border bg-popover p-1 text-popover-foreground shadow-lg [scrollbar-width:none] open:flex"
        onBeforeToggle={(event) => {
          unfollow.current?.();
          const opening = event.newState === 'open';
          setOpen(opening);
          if (opening) place(event.currentTarget);
        }}
      >
        {open && REACTIONS.map((emoji) => (
          <Button
            key={emoji} variant="ghost" size="icon" className="size-8 shrink-0 rounded-full text-lg aria-pressed:bg-primary/25"
            aria-label={`React with ${emoji}`} aria-pressed={emoji === mine}
            onClick={() => {
              list.current?.hidePopover();
              onPick(emoji === mine ? null : emoji);
            }}
          >
            {emoji}
          </Button>
        ))}
      </div>
    </>
  );
}
