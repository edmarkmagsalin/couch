import { describe, expect, it } from 'vitest';
import { formatTimestamp, parseSeekCommand, parseTimestamp, splitTimestamps } from '../src';

describe('timestamps', () => {
  it('formats', () => {
    expect(formatTimestamp(-4)).toBe('0:00');
    expect(formatTimestamp(754.9)).toBe('12:34');
    expect(formatTimestamp(5400)).toBe('1:30:00');
  });

  it('parses', () => {
    expect(parseTimestamp('1:20:59')).toBe(4859);
    expect(parseTimestamp('90:00')).toBe(5400);
    expect(parseTimestamp('1:60')).toBeNull();
    expect(parseTimestamp('1:60:00')).toBeNull();
    expect(parseTimestamp('12')).toBeNull();
  });

  it('reads only unquoted seek commands', () => {
    expect(parseSeekCommand(' /seek+1:00 ')).toBe(60);
    expect(parseSeekCommand('"/seek+1:00"')).toBeNull();
  });
});

describe('timestamps in messages', () => {
  it('finds video times', () => {
    expect(splitTimestamps('From 1:05 to 1:02:03.')).toEqual([
      { text: 'From ' }, { text: '1:05', seconds: 65 }, { text: ' to ' },
      { text: '1:02:03', seconds: 3723 }, { text: '.' },
    ]);
  });

  it('leaves other text alone', () => {
    for (const text of ['10:30pm', '1:75', 'localhost:3000', 'v1:00', 'no time']) {
      expect(splitTimestamps(text)).toEqual([{ text }]);
    }
  });
});
