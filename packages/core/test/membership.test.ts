import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { createRoom, joinRoom } from '../src/membership';

function fakeClient(...errors: ({ code: string } | null)[]) {
  const rpc = vi.fn(async (_name: string, _args: { code: string }) => ({ error: errors.shift() ?? null }));
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) },
    rpc,
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: { host_name: 'Ana' }, error: null }) }) }),
    }),
  } as unknown as SupabaseClient;
  return { client, rpc };
}

const ben = { username: ' Ben ', clientType: 'remote' as const };

describe('membership', () => {
  it('retries when a room code is taken', async () => {
    const { client, rpc } = fakeClient({ code: '23505' });
    const room = await createRoom(client, ben);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(room).toMatchObject({ username: 'Ben', host: 'Ben', userId: 'u1' });
  });

  it('normalizes the code and returns the host', async () => {
    const { client } = fakeClient();
    expect(await joinRoom(client, ' ABC123 ', ben)).toMatchObject({ code: 'abc123', host: 'Ana' });
  });

  it('passes on other errors', async () => {
    const { client } = fakeClient({ code: 'P0001' });
    await expect(joinRoom(client, 'abc123', ben)).rejects.toMatchObject({ code: 'P0001' });
  });
});
