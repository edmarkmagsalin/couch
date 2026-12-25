import {
  connectPresence, connectTyping, fetchHistory, followMessages, markSeen, mergeMessages,
  type ChatMessage, type Membership, type RoomState,
} from '@couch/core';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { getClient } from './client';

// Connects and disconnects run in turn, so a channel is never reused while closing.
let queue: Promise<unknown> = Promise.resolve();

/** Everything live about a room: who is online, the chat and who is typing. */
export function useRoom(membership: Membership) {
  const [room, setRoom] = useState<RoomState>({ participants: [], host: membership.host });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTypingNames] = useState<string[]>([]);
  const [note, setNote] = useState('Connecting...');
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  const [connects, setConnects] = useState(0);
  const typer = useRef<(isTyping: boolean) => void>(() => {});
  const marked = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    let stopTyping = () => {};
    const add = (incoming: ChatMessage[]) => {
      if (active) setMessages((current) => mergeMessages(current, incoming));
    };
    const fail = () => {
      if (active) setNote('Connection problem. Reload if it doesn’t recover.');
    };
    const loadHistory = () => void fetchHistory(getClient(), membership.code).then(add).catch(fail);

    const connection = queue.then(async () => {
      if (!active) return null;
      const client = getClient();
      const open = await connectPresence(client, membership, {
        clientType: 'remote',
        onChange: (state) => {
          if (active) setRoom(state);
        },
        onConnected: () => {
          if (!active) return;
          setNote('');
          setConnects((count) => count + 1);
          loadHistory();
        },
        onError: fail,
      });
      followMessages(client, open.channel, membership.code, (message) => add([message]), fail);
      const typist = connectTyping(open.channel, membership, setTypingNames, fail);
      typer.current = typist.setTyping;
      setChannel(open.channel);
      stopTyping = typist.stop;
      loadHistory();
      return open;
    }).catch(() => {
      if (active) setNote('Couldn’t connect. Reload to try again.');
      return null;
    });
    queue = connection;

    return () => {
      active = false;
      queue = connection.then((open) => {
        stopTyping();
        typer.current = () => {};
        return open?.disconnect();
      }).catch(() => {});
    };
  }, [membership]);

  // Messages count as seen only while the page is on screen.
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== 'visible') return;
      const fresh = messages.filter(({ id }) => id && !marked.current.has(id));
      fresh.forEach(({ id }) => marked.current.add(id!));
      void markSeen(getClient(), membership, fresh).catch(() => {
        fresh.forEach(({ id }) => marked.current.delete(id!));
      });
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [messages, membership]);

  return { channel, connects, room, messages, typing, note, setNote, setTyping: (value: boolean) => typer.current(value) };
}
