import { describe, expect, it } from 'vitest';
import { parseDock } from '../src/panel/dock';

describe('dock', () => {
  it('uses the right side unless a known place is saved', () => {
    expect(parseDock('bottom')).toBe('bottom');
    expect(parseDock(undefined)).toBe('right');
    expect(parseDock('top')).toBe('right');
  });
});
