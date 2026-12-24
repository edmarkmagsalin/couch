import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { checkPositions, type PositionSource } from '../src/positions';

describe('positions', () => {
  it('reports each user once, host first, with the sync target', async () => {
    const replies: Record<string, unknown> = { Ana: { timestamp: 20 }, Cy: null };
    const participant = (username: string) => ({ id: username, username, clientType: 'extension' as const });
    const source: PositionSource = {
      requests: { ask: async (to: string) => replies[to], answer: () => {} },
      membership: { code: 'abc123', userId: 'u2', username: 'Ben', host: 'Ana' },
      participants: ['Ben', 'Ana', 'Cy', 'Ana'].map(participant),
      ownPosition: 10,
    };
    const rpc = vi.fn(async () => ({ error: null }));

    await checkPositions({ rpc } as unknown as SupabaseClient, source, true);
    expect(rpc).toHaveBeenCalledWith('log_positions', {
      code: 'abc123',
      positions: [
        { username: 'Ana', timestamp: 20 },
        { username: 'Ben', timestamp: 10 },
        { username: 'Cy', timestamp: null },
      ],
      sync_target: 'Ben',
      on_demand: true,
    });
  });
});
