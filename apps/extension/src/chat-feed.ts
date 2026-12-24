import { mergeMessages, type ChatMessage } from '@couch/core';

/** Sent to every open panel: the room's latest messages. */
export interface ChatUpdate {
  code: string;
  messages: ChatMessage[];
}

export const CHAT_PORT = 'couch-chat';

type Listener = (update: ChatUpdate) => void;

/** Keeps the current room's messages and passes them to the panels. */
export function createChatFeed(
  fetch: (code: string) => Promise<ChatMessage[]>,
  onError: (error: unknown) => void,
) {
  let state: ChatUpdate = { code: '', messages: [] };
  const listeners = new Set<Listener>();
  const publish = () => listeners.forEach((listener) => listener(state));

  const add = (code: string, messages: ChatMessage[]) => {
    // Late results from a room that was left are dropped.
    if (code !== state.code) return;
    state = { code, messages: mergeMessages(state.messages, messages) };
    publish();
  };

  async function load() {
    const { code } = state;
    if (!code || !listeners.size) return;
    await fetch(code).then((messages) => add(code, messages)).catch(onError);
  }

  return {
    add,
    load,
    /** Pass an empty code after leaving. */
    setRoom(code: string) {
      if (code === state.code) return;
      state = { code, messages: [] };
      publish();
    },
    /** Returns a function that stops listening. */
    listen(listener: Listener) {
      listeners.add(listener);
      listener(state);
      void load();
      return () => void listeners.delete(listener);
    },
  };
}

export type ChatFeed = ReturnType<typeof createChatFeed>;
