import { describe, expect, it } from 'vitest';
import { DEFAULT_SIZE, fit, parseSize, resize } from '../src/panel/size';

const screen = { width: 1200, height: 800 };

describe('panel size', () => {
  it('uses the default for anything not saved properly', () => {
    expect(parseSize(undefined)).toEqual(DEFAULT_SIZE);
    expect(parseSize({ width: 400, height: 'tall' })).toEqual({ ...DEFAULT_SIZE, width: 400 });
  });

  it('keeps the panel within the screen', () => {
    const huge = { width: 5000, height: 5000, floatWidth: 5000, floatHeight: 5000 };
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
    expect(resize(DEFAULT_SIZE, 'float', screen, -10, -20))
      .toEqual({ ...DEFAULT_SIZE, floatWidth: 350, floatHeight: 580 });
  });

  it('stops at the minimum', () => {
    expect(resize(DEFAULT_SIZE, 'right', screen, 500, 0).width).toBe(280);
  });
});
