import { describe, expect, it } from 'vitest';
import { shrink } from '../src/panel/shrink';

function fakeStyle(initial: Record<string, [string, string]> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getPropertyValue: (name: string) => values.get(name)?.[0] ?? '',
    getPropertyPriority: (name: string) => values.get(name)?.[1] ?? '',
    setProperty: (name: string, value: string | null, priority = '') => void values.set(name, [value ?? '', priority]),
    removeProperty: (name: string) => {
      values.delete(name);
      return '';
    },
  };
}

describe('page shrinking', () => {
  it('makes room on the docked side and narrows the page', () => {
    const style = fakeStyle();
    shrink(style, 'right', 340);
    expect(Object.fromEntries(style.values)).toEqual({
      'margin-right': ['340px', 'important'],
      width: ['auto', 'important'],
    });
  });

  it('leaves the width alone when docked at the bottom', () => {
    const style = fakeStyle();
    shrink(style, 'bottom', 320);
    expect(Object.fromEntries(style.values)).toEqual({ 'margin-bottom': ['320px', 'important'] });
  });

  it('puts the page’s own styles back', () => {
    const style = fakeStyle({ width: ['100%', ''] });
    shrink(style, 'left', 340)();
    expect(Object.fromEntries(style.values)).toEqual({ width: ['100%', ''] });
  });
});
