import { cn } from '@couch/ui';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Dock } from './dock';
import { resize, type Handle, type PanelSize, type Screen } from './size';

const EDGES = {
  left: { label: 'Resize panel', className: 'inset-y-0 right-0 w-2 cursor-ew-resize' },
  right: { label: 'Resize panel', className: 'inset-y-0 left-0 w-2 cursor-ew-resize' },
};

const FLOATING: Record<Handle, { label: string; className: string }> = {
  n: { label: 'Resize from top', className: 'inset-x-0 top-0 h-2 cursor-ns-resize' },
  e: { label: 'Resize from right', className: 'inset-y-0 right-0 w-2 cursor-ew-resize' },
  s: { label: 'Resize from bottom', className: 'inset-x-0 bottom-0 h-2 cursor-ns-resize' },
  w: { label: 'Resize from left', className: 'inset-y-0 left-0 w-2 cursor-ew-resize' },
  nw: { label: 'Resize from top left', className: 'top-0 left-0 size-4 cursor-nwse-resize' },
  ne: { label: 'Resize from top right', className: 'top-0 right-0 size-4 cursor-nesw-resize' },
  sw: { label: 'Resize from bottom left', className: 'bottom-0 left-0 size-4 cursor-nesw-resize' },
  se: { label: 'Resize from bottom right', className: 'right-0 bottom-0 size-4 cursor-nwse-resize' },
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

const STEP = 20;

interface ResizeGripProps {
  dock: Dock;
  /** Which side or corner of the floating panel. Docked panels have one edge. */
  handle?: Handle;
  size: PanelSize;
  screen: Screen;
  onPreview: (size: PanelSize) => void;
  onSave: (size: PanelSize) => void;
}

/** Drag, or focus it and use the arrow keys. */
export function ResizeGrip({ dock, handle = 'se', size, screen, onPreview, onSave }: ResizeGripProps) {
  const grip = dock === 'float' ? FLOATING[handle] : EDGES[dock];

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.button) return;
    // Stops the page's text from being selected while dragging.
    event.preventDefault();
    const target = event.currentTarget;
    const { clientX, clientY } = event;
    let next = size;
    target.setPointerCapture(event.pointerId);
    target.onpointermove = (move) => {
      next = resize(size, dock, screen, move.clientX - clientX, move.clientY - clientY, handle);
      onPreview(next);
    };
    // Runs after release, cancel, or the browser taking the pointer away.
    target.onlostpointercapture = () => {
      target.onpointermove = target.onlostpointercapture = null;
      if (next !== size) onSave(next);
    };
  }

  function press(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    onSave(resize(size, dock, screen, arrow[0] * STEP, arrow[1] * STEP, handle));
  }

  return (
    <button
      type="button" aria-label={grip.label} title={`${grip.label}: drag or use arrow keys`}
      // The sides already cover every direction by keyboard, so corners are skipped.
      tabIndex={dock === 'float' && handle.length === 2 ? -1 : 0}
      // Only the cursor shows it, except for keyboard users.
      className={cn('absolute z-10 touch-none focus-visible:bg-primary/40', grip.className)}
      onPointerDown={start} onKeyDown={press}
    />
  );
}
