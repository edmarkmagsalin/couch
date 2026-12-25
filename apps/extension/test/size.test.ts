import { describe, expect, it } from 'vitest';
import { anchorAt, anchorStyle, DEFAULT_SIZE, fit, parseSize, place, resize, snapAt } from '../src/panel/size';

const screen = { width: 1200, height: 800 };

describe('panel size', () => {
  it('uses the default for anything not saved properly', () => {
    expect(parseSize(undefined)).toEqual(DEFAULT_SIZE);
    expect(parseSize({ width: 400, floatWidth: 'wide' })).toEqual({ ...DEFAULT_SIZE, width: 400 });
  });

  it('never lets the panel get too faint', () => {
    expect(parseSize({ opacity: 5 }).opacity).toBe(40);
    expect(parseSize({ opacity: 70 }).opacity).toBe(70);
  });

  it('keeps the panel within the screen', () => {
    const huge = { ...DEFAULT_SIZE, width: 5000, floatWidth: 5000, floatHeight: 5000 };
    expect(fit(huge, 'right', screen)).toEqual({ width: 960, height: 800 });
    expect(fit(huge, 'float', screen)).toEqual({ width: 1176, height: 776 });
    expect(fit(DEFAULT_SIZE, 'right', { width: 300, height: 600 }).width).toBe(240);
  });

  it('grows away from the edge it is docked to', () => {
    expect(resize(DEFAULT_SIZE, 'left', screen, 50, 0).width).toBe(390);
    expect(resize(DEFAULT_SIZE, 'right', screen, -50, 0).width).toBe(390);
  });

  it('resizes the floating panel without changing the docked size', () => {
    expect(resize(DEFAULT_SIZE, 'float', screen, 10, 10))
      .toEqual({ ...DEFAULT_SIZE, floatWidth: 350, floatHeight: 570, position: { x: 848, y: 228 } });
  });

  it('keeps the opposite corner still, whichever corner is pulled', () => {
    const middle = { ...DEFAULT_SIZE, position: { x: 400, y: 100 } };
    const pull = (corner: 'nw' | 'ne' | 'sw', dx: number, dy: number) => {
      const next = resize(middle, 'float', screen, dx, dy, corner);
      return [next.position, next.floatWidth, next.floatHeight];
    };
    expect(pull('nw', -10, -20)).toEqual([{ x: 390, y: 80 }, 350, 580]);
    expect(pull('ne', 10, -20)).toEqual([{ x: 400, y: 80 }, 350, 580]);
    expect(pull('sw', -10, 20)).toEqual([{ x: 390, y: 100 }, 350, 580]);
  });

  it('changes one direction from a side', () => {
    const middle = { ...DEFAULT_SIZE, position: { x: 400, y: 100 } };
    expect(resize(middle, 'float', screen, -10, -20, 'n'))
      .toMatchObject({ position: { x: 400, y: 80 }, floatWidth: 340, floatHeight: 580 });
    expect(resize(middle, 'float', screen, -10, -20, 'w'))
      .toMatchObject({ position: { x: 390, y: 100 }, floatWidth: 350, floatHeight: 560 });
  });

  it('stops at the screen edge without moving the opposite corner', () => {
    const next = resize({ ...DEFAULT_SIZE, position: { x: 400, y: 100 } }, 'float', screen, -900, -900, 'nw');
    expect(next).toMatchObject({ position: { x: 0, y: 0 }, floatWidth: 740, floatHeight: 660 });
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

  it('docks only near the left or right edge', () => {
    expect(snapAt({ x: 10, y: 400 }, screen)).toBe('left');
    expect(snapAt({ x: 1190, y: 400 }, screen)).toBe('right');
    expect(snapAt({ x: 600, y: 790 }, screen)).toBe(null);
  });

  it('stops at the minimum', () => {
    expect(resize(DEFAULT_SIZE, 'right', screen, 500, 0).width).toBe(280);
  });
});

describe('bubble position', () => {
  const box = { width: 150, height: 40 };

  it('is saved from the nearest edges', () => {
    expect(anchorAt({ x: 20, y: 30 }, box, screen)).toEqual({ x: 20, y: 30, fromRight: false, fromBottom: false });
    expect(anchorAt({ x: 1000, y: 700 }, box, screen)).toEqual({ x: 50, y: 60, fromRight: true, fromBottom: true });
  });

  it('stays on screen', () => {
    expect(anchorAt({ x: 5000, y: -20 }, box, screen)).toEqual({ x: 0, y: 0, fromRight: true, fromBottom: false });
    const saved = { x: 900, y: 10, fromRight: true, fromBottom: false };
    expect(anchorStyle(saved, { width: 400, height: 600 })).toEqual({ left: 'auto', right: 352, top: 10, bottom: 'auto' });
  });
});

describe('smallest floating panel', () => {
  it('keeps enough height for the chat', () => {
    expect(fit({ ...DEFAULT_SIZE, floatHeight: 100 }, 'float', screen).height).toBe(440);
  });
});
