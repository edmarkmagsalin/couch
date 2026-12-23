import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { markSeen } from '../src/seen';
import { connectTyping } from '../src/typing';

const room = { code: 'abc123', userId: 'u1', username: 'Ana', host: 'Ana' };
afterEach(() => vi.useRealTimers());

describe('typing', () => {
  it('repeats while typing and expires silent users', () => {
    vi.useFakeTimers();
    let receive: (event: { payload: object }) => void = () => {};
    const channel = {
      on: (_type: string, _filter: object, run: typeof receive) => { receive = run; },
      send: vi.fn(async () => 'ok'),
    };
    const onChange = vi.fn();
    const typing = connectTyping(channel as unknown as RealtimeChannel, room, onChange, vi.fn());

    typing.setTyping(true);
    typing.setTyping(true);
    vi.advanceTimersByTime(2_000);
    expect(channel.send).toHaveBeenCalledTimes(2);
    typing.setTyping(false);
    vi.advanceTimersByTime(4_000);
    expect(channel.send).toHaveBeenCalledTimes(3);

    receive({ payload: { userId: 'u2', username: 'Ben', isTyping: true } });
    expect(onChange).toHaveBeenLastCalledWith(['Ben']);
    vi.advanceTimersByTime(6_000);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

describe('markSeen', () => {
  it('marks only unseen messages from other people', async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const client = { from: () => ({ upsert }) } as unknown as SupabaseClient;
    const message = (id: string, sender: string, seenBy: string[] = []) =>
      ({ id, sender, seenBy, text: 'hi', time: 0 });

    await markSeen(client, room, [
      message('1', 'Ben'), message('2', 'Ana'), message('3', 'System'), message('4', 'Ben', ['Ana']),
    ]);
    expect(upsert).toHaveBeenCalledWith(
      [{ room_code: 'abc123', message_id: '1', username: 'Ana' }], expect.anything(),
    );
  });
});
