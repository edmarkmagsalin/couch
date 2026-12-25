import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchVideo } from '../src/video';

function fakeVideo() {
  const video = Object.assign(new EventTarget(), {
    paused: true, ended: false, muted: false, volume: 1, readyState: 4, currentTime: 0, currentSrc: 'a.mp4',
    clientWidth: 640, clientHeight: 360, isConnected: true,
    getAttribute: () => null,
    play: async () => { video.paused = false; },
    pause: () => { video.paused = true; },
  });
  return video;
}

function setup() {
  const video = fakeVideo();
  vi.stubGlobal('document', Object.assign(new EventTarget(), {
    title: 'Up - YouTube', hidden: false, querySelectorAll: () => [video],
  }));
  vi.stubGlobal('getComputedStyle', () => ({ display: 'block', visibility: 'visible' }));
  const events = { onAction: vi.fn(), onMedia: vi.fn() };
  return { video, events, watcher: watchVideo(events) };
}

afterEach(() => vi.unstubAllGlobals());

describe('watchVideo', () => {
  it('leaves out the events its own changes cause', () => {
    const { video, events, watcher } = setup();
    watcher.apply({ status: 'playing', timestamp: 30 });
    video.dispatchEvent(new Event('seeked'));
    video.dispatchEvent(new Event('play'));
    expect(events.onAction).not.toHaveBeenCalled();

    video.dispatchEvent(new Event('pause'));
    expect(events.onAction).toHaveBeenCalledWith('pause', 30);
    expect(events.onMedia).toHaveBeenCalledWith('Up');
    watcher.stop();
  });

  it('ignores a pause in a hidden tab', () => {
    const { video, events, watcher } = setup();
    Object.assign(document, { hidden: true });
    video.dispatchEvent(new Event('pause'));
    expect(events.onAction).not.toHaveBeenCalled();
    watcher.stop();
  });
});
