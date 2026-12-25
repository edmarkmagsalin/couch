import type { PointerEvent } from 'react';
import type { Dock } from './dock';
import { fit, place, snapAt, type PanelSize, type Point, type Screen, type Snap } from './size';

export interface Drag {
  position: Point;
  /** Where the panel docks if dropped now. */
  snap: Snap | null;
}

/** How far a docked panel is pulled before it comes loose. */
const PULL = 12;
/** Keeps the pointer on a panel that gets narrower as it starts floating. */
const HOLD = 40;

interface HeaderDrag {
  dock: Dock;
  size: PanelSize;
  screen: Screen;
  onMove: (drag: Drag) => void;
  /** `null` when the panel didn't move. */
  onEnd: (drag: Drag | null) => void;
}

export function startDrag(event: PointerEvent<HTMLElement>, { dock, size, screen, onMove, onEnd }: HeaderDrag) {
  // Buttons in the header stay buttons.
  if (event.button || (event.target as Element).closest('button')) return;
  event.preventDefault();
  const header = event.currentTarget;
  const panel = header.parentElement!.getBoundingClientRect();
  const floating = fit(size, 'float', screen);
  const { clientX, clientY } = event;
  const grabX = Math.min(clientX - panel.left, floating.width - HOLD);
  const grabY = clientY - panel.top;
  let drag: Drag | null = null;

  header.setPointerCapture(event.pointerId);
  header.onpointermove = (move) => {
    const distance = Math.hypot(move.clientX - clientX, move.clientY - clientY);
    if (!drag && (distance === 0 || (dock !== 'float' && distance < PULL))) return;
    const wanted = { x: move.clientX - grabX, y: move.clientY - grabY };
    drag = {
      position: place({ ...size, position: wanted }, floating, screen),
      snap: snapAt({ x: move.clientX, y: move.clientY }, screen),
    };
    onMove(drag);
  };
  header.onlostpointercapture = () => {
    header.onpointermove = header.onlostpointercapture = null;
    onEnd(drag);
  };
}
