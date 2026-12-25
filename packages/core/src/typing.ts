import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Membership } from './membership';

const REPEAT_MS = 2_000;
/** A device that goes silent, for example by closing, stops counting as typing. */
const EXPIRE_MS = 6_000;

export function connectTyping(
  channel: RealtimeChannel,
  { userId, username }: Membership,
  onChange: (usernames: string[]) => void,
  onError: (error: unknown) => void,
) {
  const others = new Map<string, { username: string; timer: ReturnType<typeof setTimeout> }>();
  let repeat: ReturnType<typeof setInterval> | undefined;

  const emit = () => onChange([...new Set([...others.values()].map((other) => other.username))]);

  function forget(id: string) {
    clearTimeout(others.get(id)?.timer);
    if (others.delete(id)) emit();
  }

  const send = (isTyping: boolean) => {
    void channel
      .send({ type: 'broadcast', event: 'typing', payload: { userId, username, isTyping } })
      .catch(onError);
  };

  channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
    const { userId: id, username: name, isTyping } = payload ?? {};
    // Skips this user's own other devices too.
    if (typeof id !== 'string' || typeof name !== 'string' || name === username) return;
    if (!isTyping) return forget(id);
    clearTimeout(others.get(id)?.timer);
    others.set(id, { username: name, timer: setTimeout(() => forget(id), EXPIRE_MS) });
    emit();
  });

  /** Call on each input change: `true` while there is text, `false` when sent or cleared. */
  function setTyping(isTyping: boolean) {
    if (isTyping === Boolean(repeat)) return;
    clearInterval(repeat);
    repeat = isTyping ? setInterval(() => send(true), REPEAT_MS) : undefined;
    send(isTyping);
  }

  return {
    setTyping,
    stop() {
      setTyping(false);
      for (const { timer } of others.values()) clearTimeout(timer);
      others.clear();
    },
  };
}
