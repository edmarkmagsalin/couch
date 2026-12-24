import { describe, expect, it } from 'vitest';
import { DEFAULT_SIZE, fit, parseSize, place, resize, snapAt } from '../src/panel/size';

const screen = { width: 1200, height: 800 };

describe('panel size', () => {
  it('uses the default for anything not saved properly', () => {
    expect(parseSize(undefined)).toEqual(DEFAULT_SIZE);
    expect(parseSize({ width: 400, height: 'tall' })).toEqual({ ...DEFAULT_SIZE, width: 400 });
  });

  it('keeps the panel within the screen', () => {
    const huge = { ...DEFAULT_SIZE, width: 5000, height: 5000, floatWidth: 5000, floatHeight: 5000 };
    expect(fit(huge, 'right', screen)).toEqual({ width: 960, height: 800 });
    expect(fit(huge, 'bottom', screen)).toEqual({ width: 1200, height: 640 });
    expect(fit(huge, 'float', screen)).toEqual({ width: 1176, height: 776 });
    expect(fit(DEFAULT_SIZE, 'right', { width: 300, height: 600 }).width).toBe(240);
  });

  it('grows away from the edge it is docked to', () => {
    expect(resize(DEFAULT_SIZE, 'left', screen, 50, 0).width).toBe(390);
    expect(resize(DEFAULT_SIZE, 'right', screen, -50, 0).width).toBe(390);
    expect(resize(DEFAULT_SIZE, 'bottom', screen, 0, -50).height).toBe(370);
  });

  it('resizes the floating panel without changing the docked size', () => {
    expect(resize(DEFAULT_SIZE, 'float', screen, 10, 20))
      .toEqual({ ...DEFAULT_SIZE, floatWidth: 350, floatHeight: 580, position: { x: 848, y: 228 } });
  });

  it('floats bottom right until moved, and stays on screen', () => {
    const shown = fit(DEFAULT_SIZE, 'float', screen);
    expect(place(DEFAULT_SIZE, shown, screen)).toEqual({ x: 848, y: 228 });
    expect(place({ ...DEFAULT_SIZE, position: { x: -50, y: 900 } }, shown, screen)).toEqual({ x: 0, y: 240 });
  });

  it('ignores a half saved position', () => {
    expect(parseSize({ position: { x: 5 } }).position).toBe(null);
    expect(parseSize({ position: { x: 5, y: 6 } }).position).toEqual({ x: 5, y: 6 });
  });

  it('docks only near the left, right or bottom edge', () => {
    expect(snapAt({ x: 10, y: 400 }, screen)).toBe('left');
    expect(snapAt({ x: 1190, y: 400 }, screen)).toBe('right');
    expect(snapAt({ x: 600, y: 790 }, screen)).toBe('bottom');
    expect(snapAt({ x: 600, y: 10 }, screen)).toBe(null);
  });

  it('stops at the minimum', () => {
    expect(resize(DEFAULT_SIZE, 'right', screen, 500, 0).width).toBe(280);
  });
});
