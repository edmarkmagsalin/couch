import type { SupabaseClient } from '@supabase/supabase-js';
import { readHost, type Membership } from './membership';
import { resolveHost, STATUS_CHECK_INTERVAL_MS } from './room';
import type { ClientType, Participant } from './types';

type Presence = Omit<Participant, 'id'> & { joinedAt: string };

export interface RoomState {
  /** Online devices, earliest member first. */
  participants: Participant[];
  host: string;
}

export interface PresenceOptions {
  clientType: ClientType;
  onChange: (state: RoomState) => void;
  onError: (error: unknown) => void;
  /** Runs on every (re)connect. Reload history here to catch up. */
  onConnected?: () => void;
}

/** Shows this device as online, follows who else is, and hands over the host. */
export async function connectPresence(
  client: SupabaseClient,
  { code, userId, username }: Membership,
  { clientType, onChange, onError, onConnected }: PresenceOptions,
) {
  // Database time, so join order doesn't depend on device clocks.
  const member = await client
    .from('room_members').select('joined_at').eq('room_code', code).eq('user_id', userId).single();
  if (member.error) throw member.error;
  const me: Presence = { username, clientType, joinedAt: member.data.joined_at };

  await client.realtime.setAuth();
  const channel = client.channel(`room:${code}`, {
    config: { private: true, presence: { key: userId } },
  });

  async function refresh() {
    const participants = Object.entries(channel.presenceState<Presence>())
      .flatMap(([id, [presence]]) => (presence ? [{ id, ...presence }] : []))
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
      .map(({ id, username, clientType }) => ({ id, username, clientType }));
    // Until this device is listed, the list is incomplete.
    if (!participants.some(({ id }) => id === userId)) return;

    let host = await readHost(client, code);
    if (resolveHost(participants, host) === username && host !== username) {
      const claim = await client.rpc('claim_host', { code, expected_host: host });
      if (claim.error) throw claim.error;
      host = claim.data ? username : await readHost(client, code);
      if (claim.data) await channel.send({ type: 'broadcast', event: 'host', payload: {} });
    }
    onChange({ participants, host });
  }

  // One refresh at a time, so an older result never replaces a newer one.
  let queue = Promise.resolve();
  const schedule = () => {
    queue = queue.then(refresh).catch(onError);
  };

  // Keeps a room in use from expiring.
  const touch = () => {
    void Promise.resolve(client.rpc('touch_room', { code }))
      .then(({ error }) => { if (error) onError(error); })
      .catch(onError);
  };
  const heartbeat = setInterval(touch, STATUS_CHECK_INTERVAL_MS);

  channel
    .on('presence', { event: 'sync' }, schedule)
    // The message is only a hint: the host is always read from the database.
    .on('broadcast', { event: 'host' }, schedule)
    .subscribe((status, error) => {
      // Also runs after a reconnect, which needs tracking again.
      if (status === 'SUBSCRIBED') {
        touch();
        onConnected?.();
        void channel.track(me).catch(onError);
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onError(error ?? new Error(status));
    });

  return {
    channel,
    disconnect: async () => {
      clearInterval(heartbeat);
      await client.removeChannel(channel);
    },
  };
}
