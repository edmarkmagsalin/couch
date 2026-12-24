import { cn } from '@couch/ui';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Dock } from './dock';
import { resize, type PanelSize, type Screen } from './size';

const GRIPS: Record<Dock, string> = {
  left: 'inset-y-0 right-0 w-2 cursor-ew-resize',
  right: 'inset-y-0 left-0 w-2 cursor-ew-resize',
  bottom: 'inset-x-0 top-0 h-2 cursor-ns-resize',
  float: 'right-0 bottom-0 size-6 cursor-nwse-resize bg-[linear-gradient(135deg,transparent_55%,var(--muted-foreground)_55%)]',
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

const STEP = 20;

interface ResizeGripProps {
  dock: Dock;
  size: PanelSize;
  screen: Screen;
  onPreview: (size: PanelSize) => void;
  onSave: (size: PanelSize) => void;
}

/** Drag, or focus it and use the arrow keys. */
export function ResizeGrip({ dock, size, screen, onPreview, onSave }: ResizeGripProps) {
  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.button) return;
    // Stops the page's text from being selected while dragging.
    event.preventDefault();
    const grip = event.currentTarget;
    const { clientX, clientY } = event;
    let next = size;
    grip.setPointerCapture(event.pointerId);
    grip.onpointermove = (move) => {
      next = resize(size, dock, screen, move.clientX - clientX, move.clientY - clientY);
      onPreview(next);
    };
    // Runs after release, cancel, or the browser taking the pointer away.
    grip.onlostpointercapture = () => {
      grip.onpointermove = grip.onlostpointercapture = null;
      if (next !== size) onSave(next);
    };
  }

  function press(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    onSave(resize(size, dock, screen, arrow[0] * STEP, arrow[1] * STEP));
  }

  return (
    <button
      type="button" aria-label="Resize panel" title="Drag or use arrow keys to resize"
      className={cn('absolute z-10 touch-none opacity-60 hover:bg-primary/40 focus-visible:bg-primary/40', GRIPS[dock])}
      onPointerDown={start} onKeyDown={press}
    />
  );
}
