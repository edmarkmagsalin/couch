import { describe, expect, it } from 'vitest';
import { currentPosition, furthestBehind, isPlaybackState, needsSeek, type PlaybackState } from '../src';

const state: PlaybackState = { status: 'playing', timestamp: 10, updatedAt: 1000 };

describe('sync', () => {
  it('advances only while playing', () => {
    expect(currentPosition(state, 3000)).toBe(12);
    expect(currentPosition({ ...state, status: 'paused' }, 3000)).toBe(10);
    expect(currentPosition(state, 0)).toBe(10);
  });

  it('validates states', () => {
    expect(isPlaybackState(state)).toBe(true);
    expect(isPlaybackState({ ...state, timestamp: -1 })).toBe(false);
    expect(isPlaybackState(null)).toBe(false);
  });

  it('applies the seek tolerance', () => {
    expect(needsSeek(10, 10.5)).toBe(false);
    expect(needsSeek(10, 10.6)).toBe(true);
  });

  it('finds the slowest user', () => {
    const ana = { username: 'Ana', timestamp: 20 };
    const ben = { username: 'Ben', timestamp: 15 };
    expect(furthestBehind([ana, ben])).toEqual(ben);
    expect(furthestBehind([ana, { ...ben, timestamp: 19 }])).toBeNull();
    expect(furthestBehind([ana, { ...ana, timestamp: 5 }])).toBeNull();
  });
});
