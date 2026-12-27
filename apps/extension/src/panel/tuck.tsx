import { cn } from '@couch/ui';
import { ChevronUp } from 'lucide-react';
import { useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react';

/** For controls a short panel tucks away: shown by a mouse over them, or a tap on their arrow. */
export function useTuck() {
  const [shown, setShown] = useState(false);
  // A finger "leaves" as soon as it lifts, so only the mouse counts.
  const hover = (value: boolean) => (event: PointerEvent) => {
    if (event.pointerType === 'mouse') setShown(value);
  };
  return {
    shown,
    show: () => setShown(true),
    /** Goes on the arrow’s area and on everything it shows. */
    props: {
      'data-tuck': '',
      onPointerEnter: hover(true),
      onPointerLeave: hover(false),
      onBlur: (event: FocusEvent) => {
        if (!(event.relatedTarget as Element | null)?.closest('[data-tuck]')) setShown(false);
      },
    },
  };
}

/** Stays while the keyboard is in it, or one of its menus is open. */
export const tucked = (shown: boolean) => cn(
  'bg-background/75 backdrop-blur-md has-[:focus-visible]:visible has-[[aria-expanded=true]]:visible',
  !shown && 'invisible',
);

/** A row behind an arrow, which opens over what is above it. */
export function TuckedRow({ label, children }: { label: string; children: ReactNode }) {
  const tuck = useTuck();
  return (
    <div {...tuck.props} className="relative flex w-full justify-center">
      <button
        type="button" aria-label={label} title={label} onClick={tuck.show}
        className="flex h-5 w-16 cursor-pointer items-center justify-center text-muted-foreground"
      >
        <ChevronUp aria-hidden="true" className="size-4" />
      </button>
      <div className={cn('absolute inset-x-0 bottom-full z-10 flex gap-2 rounded-lg border p-1', tucked(tuck.shown))}>
        {children}
      </div>
    </div>
  );
}
