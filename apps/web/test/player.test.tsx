import { describe, expect, it } from 'vitest';
import { pickVideo } from '../src/player/local-video';
import { restoreVolume, saveVolume } from '../src/player/volume';

const file = (name: string, type = '') => new File([''], name, { type });

describe('choosing a video', () => {
  it('accepts a video, with or without a type', () => {
    expect(pickVideo([file('a.mp4', 'video/mp4')])).toHaveProperty('file');
    expect(pickVideo([file('a.MKV')])).toHaveProperty('file');
  });

  it('explains what can’t be opened', () => {
    expect(pickVideo([])).toBeNull();
    expect(pickVideo([file('a.txt', 'text/plain')])).toHaveProperty('error');
    expect(pickVideo([file('a.mp4'), file('b.mp4')])).toHaveProperty('error');
  });
});

describe('remembered volume', () => {
  const storage = () => {
    let value: string | null = null;
    return { getItem: () => value, setItem: (_: string, next: string) => { value = next; } };
  };

  it('restores what was saved', () => {
    const saved = storage();
    saveVolume({ volume: 0.3, muted: true }, saved);
    const player = { volume: 1, muted: false };
    restoreVolume(player, saved);
    expect(player).toEqual({ volume: 0.3, muted: true });
  });

  it('ignores a missing, broken or blocked value', () => {
    const player = { volume: 1, muted: false };
    restoreVolume(player, storage());
    restoreVolume(player, { getItem: () => '{' });
    restoreVolume(player, { getItem: () => '{"volume":5}' });
    restoreVolume(player, { getItem: () => { throw new Error('blocked'); } });
    expect(player).toEqual({ volume: 1, muted: false });
  });
});
