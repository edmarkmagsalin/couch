import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { connectPresence } from '../src/presence';

async function setup(online: Record<string, string>) {
  let sync = () => {};
  const channel = {
    on: (type: string, _filter: unknown, run: () => void) => {
      if (type === 'presence') sync = run;
      return channel;
    },
    subscribe: () => channel,
    send: vi.fn(async () => 'ok'),
    presenceState: () => Object.fromEntries(Object.entries(online).map(([id, username], index) =>
      [id, [{ username, clientType: 'extension', joinedAt: `2026-01-0${index + 1}` }]])),
  };
  const query = {
    select: () => query,
    eq: () => query,
    single: async () => ({ data: { joined_at: '2026-01-02', host_name: 'Ana' }, error: null }),
  };
  const rpc = vi.fn(async () => ({ data: true, error: null }));
  const client = {
    from: () => query,
    rpc,
    channel: () => channel,
    realtime: { setAuth: async () => {} },
    removeChannel: async () => 'ok',
  } as unknown as SupabaseClient;
  const onChange = vi.fn();

  const room = await connectPresence(client, { code: 'abc123', userId: 'ben', username: 'Ben', host: 'Ana' }, {
    clientType: 'extension', onChange, onError: vi.fn(),
  });
  sync();
  return { rpc, onChange, channel, room };
}

describe('presence', () => {
  it('takes over when the host is gone', async () => {
    const { onChange, channel } = await setup({ ben: 'Ben', cy: 'Cy' });
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ host: 'Ben' })));
    expect(channel.send).toHaveBeenCalledOnce();
  });

  it('refreshes room activity until disconnected', async () => {
    vi.useFakeTimers();
    const { rpc, room } = await setup({ ana: 'Ana', ben: 'Ben' });
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(rpc).toHaveBeenCalledWith('touch_room', { code: 'abc123' });
    rpc.mockClear();
    await room.disconnect();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(rpc).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('keeps a host who is online', async () => {
    const { rpc, onChange } = await setup({ ana: 'Ana', ben: 'Ben' });
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ host: 'Ana' })));
    expect(rpc).not.toHaveBeenCalled();
  });
});
