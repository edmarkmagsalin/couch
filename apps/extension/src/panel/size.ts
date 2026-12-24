import type { Dock } from './dock';

/** Docked and floating sizes are kept apart, so resizing one leaves the other. */
export interface PanelSize {
  width: number;
  height: number;
  floatWidth: number;
  floatHeight: number;
}

export interface Screen {
  width: number;
  height: number;
}

export const DEFAULT_SIZE: PanelSize = { width: 340, height: 320, floatWidth: 340, floatHeight: 560 };

const MIN = 280;
const FLOAT_MIN_HEIGHT = 320;
/** The space around the floating panel, on both sides together. */
const FLOAT_GAP = 24;

// A screen smaller than the minimum wins over the minimum.
const clamp = (value: number, min: number, max: number) =>
  Math.round(Math.max(Math.min(value, max), Math.min(min, max)));

export function parseSize(value: unknown): PanelSize {
  const saved = (value ?? {}) as Partial<Record<keyof PanelSize, unknown>>;
  const read = (key: keyof PanelSize) => {
    const number = saved[key];
    return typeof number === 'number' && Number.isFinite(number) ? number : DEFAULT_SIZE[key];
  };
  return {
    width: read('width'), height: read('height'),
    floatWidth: read('floatWidth'), floatHeight: read('floatHeight'),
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

/** The size after the grip moved by `dx` and `dy` pixels. */
export function resize(size: PanelSize, dock: Dock, screen: Screen, dx: number, dy: number): PanelSize {
  const shown = fit(size, dock, screen);
  // The floating panel sits bottom right, so it grows up and to the left.
  const next = dock === 'float'
    ? { ...size, floatWidth: shown.width - dx, floatHeight: shown.height - dy }
    : dock === 'bottom'
      ? { ...size, height: shown.height - dy }
      : { ...size, width: dock === 'left' ? shown.width + dx : shown.width - dx };
  const limited = fit(next, dock, screen);
  if (dock === 'float') return { ...next, floatWidth: limited.width, floatHeight: limited.height };
  if (dock === 'bottom') return { ...next, height: limited.height };
  return { ...next, width: limited.width };
}
