import {
  askVolume, connectRequests, currentPosition, fetchPlayback, followPlayback, followVolume, logPlaybackAction,
  measureClockOffset, setDeviceVolume, setPlayback,
  type Membership, type PlaybackAction, type PlaybackState, type PlaybackStatus, type Requests,
} from '@couch/core';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { getClient } from './client';

const newest = (current: PlaybackState | null, next: PlaybackState) =>
  current && current.updatedAt > next.updatedAt ? current : next;

/** Room playback, plus the volume of this user's own extension. */
export function usePlayback(
  membership: Membership,
  channel: RealtimeChannel | null,
  /** Changes on each reconnect and when devices come or go. */
  refreshKey: string,
) {
  const [state, setState] = useState<PlaybackState | null>(null);
  const [volume, setVolume] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [note, setNote] = useState('');
  const offset = useRef(0);
  const requests = useRef<Requests | null>(null);

  const apply = (next: PlaybackState) => setState((current) => newest(current, next));
  const load = () => fetchPlayback(getClient(), membership.code).then(apply);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!channel) return;
    requests.current = connectRequests(channel, membership);
    followPlayback(channel, membership.userId, apply);
    followVolume(channel, membership, setVolume);
  }, [channel, membership]);

  useEffect(() => {
    if (!requests.current) return;
    void measureClockOffset(getClient()).then((value) => {
      offset.current = value;
    }).catch(() => {});
    void load().catch(() => setNote('Couldn’t load playback.'));
    void askVolume(requests.current, membership.username).then(setVolume);
  }, [channel, refreshKey]);

  const position = () => (state ? currentPosition(state, Date.now() + offset.current) : 0);

  /** A person's action: change the room, then say so in the chat. */
  async function change(action: PlaybackAction, timestamp: number, status?: PlaybackStatus) {
    setNote('');
    try {
      await setPlayback(getClient(), membership.code, timestamp, status);
      await load();
      await logPlaybackAction(getClient(), membership.code, action, timestamp);
    } catch {
      setNote('Couldn’t change playback. Try again.');
    }
  }

  async function syncFromExtension() {
    setNote('');
    const reply = await requests.current?.ask(membership.username, 'playback') as
      { status?: unknown; timestamp?: unknown } | null | undefined;
    if (typeof reply?.timestamp !== 'number' || (reply.status !== 'playing' && reply.status !== 'paused')) {
      return setNote('No video to sync from. Make sure Couch is open on your computer.');
    }
    await change('seek', reply.timestamp, reply.status);
  }

  async function changeVolume(value: number) {
    setVolume(value);
    if (requests.current && !(await setDeviceVolume(requests.current, membership.username, value))) {
      setVolume(null);
    }
  }

  return {
    ready: state !== null,
    playing: state?.status === 'playing',
    position: state ? currentPosition(state, now + offset.current) : 0,
    volume,
    note,
    setNote,
    togglePlay: () => change(
      state?.status === 'playing' ? 'pause' : 'play', position(), state?.status === 'playing' ? 'paused' : 'playing',
    ),
    seekTo: (timestamp: number) => change('seek', Math.max(0, timestamp)),
    seekBy: (seconds: number) => change('seek', Math.max(0, position() + seconds)),
    syncFromExtension,
    changeVolume,
  };
}

export type Playback = ReturnType<typeof usePlayback>;
