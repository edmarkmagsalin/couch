import { needsSeek, SEEK_TOLERANCE_SECONDS, type PlaybackStatus } from '@couch/core';

export interface VideoEvents {
  /** Something the person did on the page. Changes made through `apply` are left out. */
  onAction?: (action: 'play' | 'pause' | 'seek', timestamp: number) => void;
  onVolume?: (volume: number | null) => void;
  /** A different video was loaded. */
  onMedia?: (title: string) => void;
}

interface State {
  status: PlaybackStatus;
  timestamp: number;
}

/** How long to wait for the event an `apply` causes, before treating it as the person's. */
const ECHO_MS = 2_000;

const area = (video: HTMLVideoElement) => video.clientWidth * video.clientHeight;
const isPlaying = (video: HTMLVideoElement) => !video.paused && !video.ended && video.readyState >= 2;

function isVisible(video: HTMLVideoElement) {
  const style = getComputedStyle(video);
  return area(video) > 0 && style.display !== 'none' && style.visibility !== 'hidden';
}

const titleOf = (video: HTMLVideoElement) =>
  video.getAttribute('title')?.trim()
  || document.title.replace(/\s*[|-]\s*(YouTube|Cinejoy|Cinegram)\s*$/i, '').trim()
  || 'Untitled video';

/** Finds the page's main video, follows what the person does with it and controls it. */
export function watchVideo(events: VideoEvents = {}) {
  let video: HTMLVideoElement | null = null;
  let listeners = new AbortController();
  let pending: State | null = null;
  let mediaKey = '';
  let expected: { status?: PlaybackStatus; seek?: number; until: number } = { until: 0 };

  const volumeOf = () => (video ? (video.muted ? 0 : video.volume) : null);

  function announceMedia() {
    if (!video || video.readyState < 1) return;
    const key = video.currentSrc || titleOf(video);
    if (key === mediaKey) return;
    mediaKey = key;
    events.onMedia?.(titleOf(video));
  }

  function report(action: 'play' | 'pause') {
    const status = action === 'play' ? 'playing' : 'paused';
    if (Date.now() < expected.until && expected.status === status) {
      delete expected.status;
      return;
    }
    // Browsers and sites pause hidden tabs: that isn't the person.
    if (action === 'pause' && document.hidden) return;
    events.onAction?.(action, video!.currentTime);
  }

  function attach(next: HTMLVideoElement | null) {
    listeners.abort();
    listeners = new AbortController();
    video = next;
    events.onVolume?.(volumeOf());
    if (!video) return;

    const options = { signal: listeners.signal };
    video.addEventListener('play', () => report('play'), options);
    video.addEventListener('pause', () => report('pause'), options);
    video.addEventListener('seeked', () => {
      const target = expected.seek;
      delete expected.seek;
      if (target !== undefined && Date.now() < expected.until
        && Math.abs(video!.currentTime - target) <= SEEK_TOLERANCE_SECONDS) return;
      events.onAction?.('seek', video!.currentTime);
    }, options);
    video.addEventListener('volumechange', () => events.onVolume?.(volumeOf()), options);
    video.addEventListener('loadedmetadata', announceMedia, options);
    announceMedia();
    if (pending) apply(pending);
  }

  function scan(playing?: HTMLVideoElement) {
    // Stays on a playing video, even if a bigger preview appears.
    const next = playing
      ?? (video?.isConnected && isPlaying(video) ? video : null)
      ?? [...document.querySelectorAll('video')].filter(isVisible).sort((a, b) => area(b) - area(a))[0]
      ?? null;
    if (next !== video) attach(next);
  }

  /** Moves the video to the room's state, or remembers it until a video appears. */
  function apply(state: State) {
    if (!video) {
      pending = state;
      return;
    }
    pending = null;
    expected = { until: Date.now() + ECHO_MS };
    if (needsSeek(video.currentTime, state.timestamp)) {
      expected.seek = state.timestamp;
      video.currentTime = state.timestamp;
    }
    if (state.status === 'playing' && video.paused) {
      expected.status = 'playing';
      void video.play().catch((error) => console.warn('Couch: playback was blocked', error));
    } else if (state.status === 'paused' && !video.paused) {
      expected.status = 'paused';
      video.pause();
    }
  }

  const found = new AbortController();
  document.addEventListener('playing', (event) => {
    if (event.target instanceof HTMLVideoElement) scan(event.target);
  }, { capture: true, signal: found.signal });
  const timer = setInterval(scan, 500, undefined);
  scan();

  return {
    apply,
    getState: (): State | null =>
      video ? { status: video.paused ? 'paused' : 'playing', timestamp: video.currentTime } : null,
    getVolume: volumeOf,
    setVolume(volume: number) {
      if (!video) return;
      video.volume = volume;
      video.muted = volume === 0;
    },
    stop() {
      clearInterval(timer);
      found.abort();
      listeners.abort();
    },
  };
}
