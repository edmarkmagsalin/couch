import { describe, expect, it, vi } from 'vitest';
import {
  parseTracks, pickTrack, readAllEmbeddedSubtitles, readEmbeddedSubtitles, stageLabel, textTracks, trackLabels, type Engine,
} from '../src/player/embedded-subtitles';

const log = `Input #0, matroska,webm, from '/input/video.mkv':
  Stream #0:0: Video: h264 (High), yuv420p, 64x64
    Metadata:
      title           : Feature
  Stream #0:1(spa): Subtitle: ass
  Stream #0:2[0x3](eng): Subtitle: subrip (srt) (default)
    Metadata:
      title           : English SDH
  Stream #0:3(jpn): Subtitle: hdmv_pgs_subtitle`;

const vtt = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n';
const video = new File([''], 'film.mkv');

function fake(output = log, code = 0) {
  const engine: Engine = {
    open: vi.fn(async () => '/input/video.mkv'),
    run: vi.fn(async (args: string[]) => ({ code: args.includes('-map') ? code : 1, log: output })),
    read: vi.fn(async () => vtt),
    close: vi.fn(),
  };
  return { engine, createEngine: async () => engine, signal: new AbortController().signal };
}

describe('tracks', () => {
  it('lists subtitle tracks with their details', () => {
    const tracks = parseTracks(log);
    expect(tracks.map(({ index }) => index)).toEqual([1, 2, 3]);
    expect(tracks[1]).toEqual({ index: 2, codec: 'subrip', language: 'eng', title: 'English SDH', isDefault: true });
    expect(tracks[0]!.title).toBeUndefined();
    expect(textTracks(tracks)).toHaveLength(2);
  });

  it('prefers the default, then English, then the first', () => {
    const track = (index: number, language: string, isDefault = false) => ({ index, codec: 'subrip', language, isDefault });
    expect(pickTrack([track(1, 'eng'), track(2, 'spa', true)])?.index).toBe(2);
    expect(pickTrack([track(1, 'spa'), track(2, 'eng')])?.index).toBe(2);
    expect(pickTrack([track(1, 'spa'), track(2, 'jpn')])?.index).toBe(1);
    expect(pickTrack([])).toBeUndefined();
  });
});

describe('status text', () => {
  it('names the language when it is known', () => {
    const track = (language?: string) => ({ index: 1, codec: 'subrip', language, isDefault: false });
    expect(stageLabel('reading', track('eng'))).toBe('Reading the English subtitles…');
    for (const unknown of [undefined, 'und', '??']) {
      expect(stageLabel('reading', track(unknown))).toBe('Reading the subtitles…');
    }
  });
});

describe('track labels', () => {
  it('uses the language and title, and tells repeats apart', () => {
    const track = (language?: string, title?: string) => ({ index: 1, codec: 'subrip', language, title, isDefault: false });
    expect(trackLabels([
      track('eng'), track('eng', 'SDH'), track('eng', 'English forced'), track(undefined, 'Signs'),
    ])).toEqual(['English', 'English – SDH', 'English forced', 'Signs']);
    expect(trackLabels([track('spa'), track('spa'), track()]))
      .toEqual(['Spanish (track 1)', 'Spanish (track 2)', 'Unnamed']);
  });
});

describe('reading embedded subtitles', () => {
  it('converts the chosen track and closes ffmpeg', async () => {
    const options = fake();
    const onStage = vi.fn();
    const result = await readEmbeddedSubtitles(video, { ...options, onStage });
    expect(result).toMatchObject({ status: 'loaded', vtt, track: { index: 2 } });
    expect(options.engine.run).toHaveBeenLastCalledWith(expect.arrayContaining(['0:2']));
    expect(onStage.mock.calls.map(([stage]) => stage)).toEqual(['loading', 'checking', 'reading']);
    expect(options.engine.close).toHaveBeenCalled();
  });

  it('reads the track the viewer picked', async () => {
    expect(await readEmbeddedSubtitles(video, { ...fake(), index: 1 })).toMatchObject({ track: { index: 1 } });
  });

  it('says when there are none, or only images', async () => {
    expect(await readEmbeddedSubtitles(video, fake(''))).toEqual({ status: 'none' });
    expect(await readEmbeddedSubtitles(video, fake('  Stream #0:1: Subtitle: dvd_subtitle'))).toEqual({ status: 'unsupported' });
  });

  it('fails when the track can’t be converted', async () => {
    const options = fake(log, 1);
    await expect(readEmbeddedSubtitles(video, options)).rejects.toThrow('converted');
    expect(options.engine.close).toHaveBeenCalled();
  });

  it('stops when cancelled', async () => {
    const options = fake();
    const controller = new AbortController();
    const onStage = (stage: string) => stage === 'reading' && controller.abort();
    await expect(readEmbeddedSubtitles(video, { ...options, signal: controller.signal, onStage }))
      .rejects.toMatchObject({ name: 'AbortError' });
    expect(options.engine.read).not.toHaveBeenCalled();
    expect(options.engine.close).toHaveBeenCalled();
  });
});

describe('reading every embedded track', () => {
  it('converts the text tracks in one pass', async () => {
    const options = fake();
    const result = await readAllEmbeddedSubtitles(video, options);
    expect(result).toMatchObject({ status: 'loaded', index: 2, subtitles: [{ track: { index: 1 } }, { track: { index: 2 } }] });
    expect(options.engine.run).toHaveBeenCalledTimes(2);
    expect(options.engine.run).toHaveBeenLastCalledWith(expect.arrayContaining(['0:1', '1.vtt', '0:2', '2.vtt']));
    expect(options.engine.close).toHaveBeenCalled();
  });

  it('keeps the tracks that work when one is broken', async () => {
    const options = fake();
    vi.mocked(options.engine.run).mockImplementation(async (args) => (
      { code: args.includes('0:1') || !args.includes('-map') ? 1 : 0, log }
    ));
    expect(await readAllEmbeddedSubtitles(video, options))
      .toMatchObject({ index: 2, subtitles: [{ track: { index: 2 } }] });
  });

  it('leaves out empty tracks, and fails when none are left', async () => {
    const options = fake();
    vi.mocked(options.engine.read).mockResolvedValue('WEBVTT\n');
    await expect(readAllEmbeddedSubtitles(video, options)).rejects.toThrow('could be read');
  });

  it('says when there are none', async () => {
    expect(await readAllEmbeddedSubtitles(video, fake(''))).toEqual({ status: 'none' });
  });
});
