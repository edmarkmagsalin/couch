import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Membership } from './membership';
import { REPLY_TIMEOUT_MS } from './room';

/** Return `undefined` to stay silent, so another device can answer. May be async. */
type Handler = (data: unknown) => unknown;

/** Asks the devices of one user something over the room channel. */
export function connectRequests(channel: RealtimeChannel, { userId, username }: Membership) {
  const handlers = new Map<string, Handler>();
  const pending = new Map<string, (data: unknown) => void>();

  channel
    .on('broadcast', { event: 'request' }, async ({ payload }) => {
      const { id, kind, from, to, data } = payload ?? {};
      if (to !== username) return;
      // A failed handler stays silent too.
      const reply = await Promise.resolve(handlers.get(kind)?.(data)).catch(() => undefined);
      if (reply === undefined) return;
      void channel.send({ type: 'broadcast', event: 'reply', payload: { id, to: from, data: reply } });
    })
    .on('broadcast', { event: 'reply' }, ({ payload }) => {
      if (payload?.to === userId) pending.get(payload.id)?.(payload.data);
    });

  return {
    answer(kind: string, handler: Handler): void {
      handlers.set(kind, handler);
    },
    /** Resolves with the first reply, or `null` when nobody answers in time. */
    ask(to: string, kind: string, data?: unknown): Promise<unknown> {
      const id = crypto.randomUUID();
      return new Promise((resolve) => {
        const finish = (reply: unknown) => {
          clearTimeout(timer);
          pending.delete(id);
          resolve(reply);
        };
        const timer = setTimeout(finish, REPLY_TIMEOUT_MS, null);
        pending.set(id, finish);
        void channel
          .send({ type: 'broadcast', event: 'request', payload: { id, kind, from: userId, to, data } })
          .catch(() => finish(null));
      });
    },
  };
}

export type Requests = ReturnType<typeof connectRequests>;
