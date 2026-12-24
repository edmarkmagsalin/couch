import { cn } from '@couch/ui';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Dock } from './dock';
import { resize, type Corner, type PanelSize, type Screen } from './size';

const EDGES = {
  left: { label: 'Resize panel', className: 'inset-y-0 right-0 w-2 cursor-ew-resize hover:bg-primary/40' },
  right: { label: 'Resize panel', className: 'inset-y-0 left-0 w-2 cursor-ew-resize hover:bg-primary/40' },
};

// Each mark follows the panel’s rounded corner.
const CORNER_GRIPS: Record<Corner, { label: string; className: string }> = {
  nw: { label: 'Resize from top left', className: 'top-0 left-0 cursor-nwse-resize rounded-tl-2xl border-t-3 border-l-3' },
  ne: { label: 'Resize from top right', className: 'top-0 right-0 cursor-nesw-resize rounded-tr-2xl border-t-3 border-r-3' },
  sw: { label: 'Resize from bottom left', className: 'bottom-0 left-0 cursor-nesw-resize rounded-bl-2xl border-b-3 border-l-3' },
  se: { label: 'Resize from bottom right', className: 'right-0 bottom-0 cursor-nwse-resize rounded-br-2xl border-r-3 border-b-3' },
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

const STEP = 20;

interface ResizeGripProps {
  dock: Dock;
  /** Which corner of the floating panel. Docked panels have one edge. */
  corner?: Corner;
  size: PanelSize;
  screen: Screen;
  onPreview: (size: PanelSize) => void;
  onSave: (size: PanelSize) => void;
}

/** Drag, or focus it and use the arrow keys. */
export function ResizeGrip({ dock, corner = 'se', size, screen, onPreview, onSave }: ResizeGripProps) {
  const grip = dock === 'float' ? CORNER_GRIPS[corner] : EDGES[dock];

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.button) return;
    // Stops the page's text from being selected while dragging.
    event.preventDefault();
    const target = event.currentTarget;
    const { clientX, clientY } = event;
    let next = size;
    target.setPointerCapture(event.pointerId);
    target.onpointermove = (move) => {
      next = resize(size, dock, screen, move.clientX - clientX, move.clientY - clientY, corner);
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
    onSave(resize(size, dock, screen, arrow[0] * STEP, arrow[1] * STEP, corner));
  }

  return (
    <button
      type="button" aria-label={grip.label} title={`${grip.label}: drag or use arrow keys`}
      className={cn(
        'absolute z-10 touch-none border-muted-foreground/60 hover:border-primary focus-visible:border-primary',
        dock === 'float' && 'size-4',
        grip.className,
      )}
      onPointerDown={start} onKeyDown={press}
    />
  );
}
