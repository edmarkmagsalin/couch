import type { Dock } from './dock';

/** Docked and floating sizes are kept apart, so resizing one leaves the other. */
export interface PanelSize {
  width: number;
  height: number;
  floatWidth: number;
  floatHeight: number;
  /** Top left of the floating panel. `null` until it is first moved or resized. */
  position: Point | null;
}

export interface Point {
  x: number;
  y: number;
}

export type Snap = 'left' | 'right' | 'bottom';

export interface Screen {
  width: number;
  height: number;
}

export const DEFAULT_SIZE: PanelSize = { width: 340, height: 320, floatWidth: 340, floatHeight: 560, position: null };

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
    width: read('width'), height: read('height'),
    floatWidth: read('floatWidth'), floatHeight: read('floatHeight'),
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
  if (dock === 'bottom') return { width: screen.width, height: clamp(size.height, MIN, screen.height * 0.8) };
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

export function snapAt({ x, y }: Point, screen: Screen): Snap | null {
  if (x < SNAP) return 'left';
  if (screen.width - x < SNAP) return 'right';
  return screen.height - y < SNAP ? 'bottom' : null;
}

/** The size after the grip moved by `dx` and `dy` pixels. */
export function resize(size: PanelSize, dock: Dock, screen: Screen, dx: number, dy: number): PanelSize {
  const shown = fit(size, dock, screen);
  const next = dock === 'float'
    // The top left corner stays put while the bottom right one moves.
    ? { ...size, floatWidth: shown.width + dx, floatHeight: shown.height + dy, position: place(size, shown, screen) }
    : dock === 'bottom'
      ? { ...size, height: shown.height - dy }
      : { ...size, width: dock === 'left' ? shown.width + dx : shown.width - dx };
  const limited = fit(next, dock, screen);
  if (dock === 'float') return { ...next, floatWidth: limited.width, floatHeight: limited.height };
  if (dock === 'bottom') return { ...next, height: limited.height };
  return { ...next, width: limited.width };
}
