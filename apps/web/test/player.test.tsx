import { describe, expect, it } from 'vitest';
import { pickFiles } from '../src/player/local-video';
import { offsetLabel, readSubtitles, shiftSubtitles } from '../src/player/subtitles';
import { linkFromQuery, parseVideoLink } from '../src/player/video-link';
import { restoreVolume, saveVolume } from '../src/player/volume';

const file = (name: string, type = '') => new File([''], name, { type });

describe('choosing files', () => {
  it('accepts a video, with or without a type', () => {
    expect(pickFiles([file('a.mp4', 'video/mp4')])).toHaveProperty('video');
    expect(pickFiles([file('a.MKV')])).toHaveProperty('video');
  });

  it('accepts subtitles, alone or with a video', () => {
    expect(pickFiles([file('a.SRT')])).toHaveProperty('subtitle.name', 'a.SRT');
    const both = pickFiles([file('a.vtt'), file('a.mp4')]);
    expect(both).toHaveProperty('video.name', 'a.mp4');
    expect(both).toHaveProperty('subtitle.name', 'a.vtt');
  });

  it('explains what can’t be opened', () => {
    expect(pickFiles([])).toBeNull();
    expect(pickFiles([file('a.txt', 'text/plain')])).toHaveProperty('error');
    expect(pickFiles([file('a.mp4'), file('b.mp4')])).toHaveProperty('error');
    expect(pickFiles([file('a.srt'), file('b.srt')])).toHaveProperty('error');
  });
});

describe('subtitles', () => {
  const srt = '1\r\n00:00:01,500 --> 00:00:03,000\r\nMeet at 00:00:01,500\r\n';
  const read = (text: string) => readSubtitles(new File([text], 'a.srt'));

  it('turns SRT into WebVTT, leaving the dialogue alone', async () => {
    expect(shiftSubtitles((await read(srt))!, 0)).toBe(
      'WEBVTT\n\n1\n00:00:01.500 --> 00:00:03.000\nMeet at 00:00:01,500\n',
    );
  });

  it('moves cues, never before the start', () => {
    const vtt = 'WEBVTT\n\n00:01.000 --> 00:03.000 line:0\nHi';
    expect(shiftSubtitles(vtt, 0.5)).toContain('00:00:01.500 --> 00:00:03.500 line:0');
    expect(shiftSubtitles(vtt, -2)).toContain('00:00:00.000 --> 00:00:01.000');
  });

  it('reads files that aren’t UTF-8', async () => {
    const bytes = new Uint8Array([...new TextEncoder().encode('00:00:01,000 --> 00:00:02,000\nCaf'), 0xe9]);
    expect(await readSubtitles(new File([bytes], 'a.srt'))).toContain('Café');
  });

  it('refuses a file without timed lines', async () => {
    expect(await read('just words')).toBeNull();
  });

  it('labels the offset', () => {
    expect([0, 0.5, -1].map(offsetLabel)).toEqual(['In sync', '+0.5s', '-1.0s']);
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
