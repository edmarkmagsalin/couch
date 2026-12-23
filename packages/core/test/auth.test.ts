import { describe, expect, it, vi } from 'vitest';
import { ensureSignedIn, type AnonymousAuth } from '../src/auth';

const auth = (saved: string | null): AnonymousAuth => ({
  getSession: async () => ({ data: { session: saved ? { user: { id: saved } } : null }, error: null }),
  signInAnonymously: vi.fn(async () => ({ data: { user: { id: 'new' } }, error: null })),
});

describe('ensureSignedIn', () => {
  it('reuses a saved session', async () => {
    const client = auth('old');
    expect(await ensureSignedIn(client)).toBe('old');
    expect(client.signInAnonymously).not.toHaveBeenCalled();
  });

  it('signs in when there is none', async () => {
    expect(await ensureSignedIn(auth(null))).toBe('new');
  });
});
