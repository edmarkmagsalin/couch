import type { Membership } from '@couch/core';

type Connect = (room: Membership) => Promise<{ disconnect: () => Promise<void> }>;

/** Keeps at most one connection, for the room that was asked for last. */
export function createConnector(connect: Connect, onError: (error: unknown) => void) {
  let key = '';
  let open: Awaited<ReturnType<Connect>> | null = null;
  let queue = Promise.resolve();

  return (room: Membership | null): Promise<void> => {
    queue = queue.then(async () => {
      const next = room ? `${room.code}:${room.userId}:${room.username}` : '';
      if (next === key) return;
      await open?.disconnect();
      open = null;
      key = '';
      if (!room) return;
      open = await connect(room);
      // Set only once connected, so a failed attempt is tried again.
      key = next;
    }).catch(onError);
    return queue;
  };
}
