import type { Dock } from './dock';

/** Docked and floating sizes are kept apart, so resizing one leaves the other. */
export interface PanelSize {
  width: number;
  floatWidth: number;
  floatHeight: number;
  /** Top left of the floating panel. `null` until it is first moved or resized. */
  position: Point | null;
}

export interface Point {
  x: number;
  y: number;
}

export type Snap = 'left' | 'right';

/** Sides, then corners so they sit on top. Named by compass direction: `nw` is top left. */
export const HANDLES = ['n', 'e', 's', 'w', 'nw', 'ne', 'sw', 'se'] as const;
export type Handle = (typeof HANDLES)[number];

export interface Screen {
  width: number;
  height: number;
}

export const DEFAULT_SIZE: PanelSize = { width: 340, floatWidth: 340, floatHeight: 560, position: null };

const MIN = 280;
const FLOAT_MIN_HEIGHT = 320;
/** The space around the floating panel, on both sides together. */
const FLOAT_GAP = 24;
/** How close to an edge the pointer has to be to dock. */
const SNAP = 24;

// A screen smaller than the minimum wins over the minimum.
const clamp = (value: number, min: number, max: number) =>
  Math.round(Math.max(Math.min(value, max), Math.min(min, max)));

export function parseSize(value: unknown): PanelSize {
  const saved = (value ?? {}) as Partial<Record<keyof PanelSize, unknown>>;
  const point = saved.position as Partial<Point> | null | undefined;
  const read = (key: Exclude<keyof PanelSize, 'position'>) => {
    const number = saved[key];
    return typeof number === 'number' && Number.isFinite(number) ? number : DEFAULT_SIZE[key];
  };
  return {
    width: read('width'), floatWidth: read('floatWidth'), floatHeight: read('floatHeight'),
    position: Number.isFinite(point?.x) && Number.isFinite(point?.y) ? { x: point!.x!, y: point!.y! } : null,
  };
}

/** The size to show: the saved one, limited to this screen. */
export function fit(size: PanelSize, dock: Dock, screen: Screen): Screen {
  if (dock === 'float') {
    return {
      width: clamp(size.floatWidth, MIN, screen.width - FLOAT_GAP),
      height: clamp(size.floatHeight, FLOAT_MIN_HEIGHT, screen.height - FLOAT_GAP),
    };
  }
  return { width: clamp(size.width, MIN, screen.width * 0.8), height: screen.height };
}

/** Where the floating panel goes: bottom right until moved, and always on screen. */
export function place({ position }: PanelSize, shown: Screen, screen: Screen): Point {
  const { x, y } = position ?? {
    x: screen.width - shown.width - FLOAT_GAP / 2,
    y: screen.height - shown.height - FLOAT_GAP / 2,
  };
  return { x: clamp(x, 0, screen.width - shown.width), y: clamp(y, 0, screen.height - shown.height) };
}

export function snapAt({ x }: Point, screen: Screen): Snap | null {
  if (x < SNAP) return 'left';
  return screen.width - x < SNAP ? 'right' : null;
}

/** The size after the grip moved by `dx` and `dy` pixels. `handle` is for the floating panel. */
export function resize(
  size: PanelSize, dock: Dock, screen: Screen, dx: number, dy: number, handle: Handle = 'se',
): PanelSize {
  const shown = fit(size, dock, screen);
  if (dock !== 'float') {
    const width = shown.width + (dock === 'left' ? dx : -dx);
    return { ...size, width: fit({ ...size, width }, dock, screen).width };
  }
  const at = place(size, shown, screen);
  const west = handle.includes('w');
  const north = handle.includes('n');
  // A side handle changes one direction only.
  const wider = west ? -dx : handle.includes('e') ? dx : 0;
  const taller = north ? -dy : handle.includes('s') ? dy : 0;
  // The opposite side stays put, so the panel only grows as far as the screen edge.
  const right = at.x + shown.width;
  const bottom = at.y + shown.height;
  const wanted = fit({
    ...size,
    floatWidth: Math.min(shown.width + wider, west ? right : screen.width - at.x),
    floatHeight: Math.min(shown.height + taller, north ? bottom : screen.height - at.y),
  }, dock, screen);
  return {
    ...size,
    floatWidth: wanted.width,
    floatHeight: wanted.height,
    position: { x: west ? right - wanted.width : at.x, y: north ? bottom - wanted.height : at.y },
  };
}
