import { describe, expect, it } from 'vitest';
import { syncStatus } from '../src/panel/sync-status';

const check = (syncTarget: string | null, ana: number | null, ben: number | null) => ({
  sender: 'System', text: 'Playback time check', time: 1000,
  positionCheck: {
    heading: 'Playback time check', syncTarget,
    positions: [{ username: 'Ana', timestamp: ana }, { username: 'Ben', timestamp: ben }],
  },
});
const synced = { sender: 'System', text: 'Everyone synced to Ben and started playback at 12:30.', time: 2000 };

describe('sync status', () => {
  it('says when nothing has been checked', () => {
    expect(syncStatus([], 'Ana')).toEqual({ text: 'Times not checked yet', target: null, checkedAt: null });
  });

  it('offers a sync to whoever is behind', () => {
    expect(syncStatus([check('Ben', 754, 750)], 'Ana')).toEqual({ text: 'Ben is 4s behind', target: 'Ben', checkedAt: 1000 });
    expect(syncStatus([check('Ben', 815, 750)], 'Ben').text).toBe('You are 1m 5s behind');
  });

  it('reads only the newest check', () => {
    expect(syncStatus([check('Ben', 754, 750), check(null, 754, 754)], 'Ana').text).toBe('In sync');
  });

  it('drops the offer after a sync', () => {
    expect(syncStatus([check('Ben', 754, 750), synced], 'Ana').target).toBe(null);
  });

  it('doesn’t claim to be in sync with only one time', () => {
    expect(syncStatus([check(null, 754, null)], 'Ana').text).toBe('Not enough video times to compare');
  });
});
