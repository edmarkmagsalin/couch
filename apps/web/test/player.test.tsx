import { describe, expect, it } from 'vitest';
import { pickVideo } from '../src/player/local-video';
import { linkFromQuery, parseVideoLink } from '../src/player/video-link';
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

describe('video links', () => {
  it('names the video from its link', () => {
    expect(parseVideoLink(' https://a.test/v/My%20film.mp4?key=1 ')).toEqual({
      video: { url: 'https://a.test/v/My%20film.mp4?key=1', name: 'My film.mp4', kind: 'LINK' },
    });
    expect(parseVideoLink('https://a.test/')).toHaveProperty('video.name', 'a.test');
    expect(parseVideoLink('https://a.test/100%.mp4')).toHaveProperty('video.name', '100%.mp4');
  });

  it('refuses what isn’t a web link', () => {
    expect(parseVideoLink('a film')).toHaveProperty('error');
    expect(parseVideoLink('javascript:alert(1)')).toHaveProperty('error');
  });

  it('reads `?url=`', () => {
    expect(linkFromQuery('?url=https%3A%2F%2Fa.test%2Fb.mp4')).toHaveProperty('video.url', 'https://a.test/b.mp4');
    expect(linkFromQuery('')).toBeNull();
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
