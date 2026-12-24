import { describe, expect, it } from 'vitest';
import { parseDock } from '../src/panel/dock';

describe('dock', () => {
  it('uses the right side unless a known place is saved', () => {
    expect(parseDock('left')).toBe('left');
    // Saved by an earlier build that could dock at the bottom.
    expect(parseDock('bottom')).toBe('right');
    expect(parseDock(undefined)).toBe('right');
    expect(parseDock('top')).toBe('right');
  });
});
