import { mergeMessages, type ChatMessage } from '@couch/core';

/** Sent to every open panel: the room's latest messages. */
export interface ChatUpdate {
  code: string;
  messages: ChatMessage[];
  /** Other people typing right now. */
  typing: string[];
  /** A message that has just arrived. Sent once, never with history. */
  fresh?: ChatMessage;
}

/** What a panel tells the service worker over the same port. */
export type ChatSignal =
  | { type: 'typing'; isTyping: boolean }
  /** The messages are on screen. */
  | { type: 'visible' };

export const CHAT_PORT = 'couch-chat';

type Listener = (update: ChatUpdate) => void;

/** Keeps the current room's messages and passes them to the panels. */
export function createChatFeed(
  fetch: (code: string) => Promise<ChatMessage[]>,
  markSeen: (messages: ChatMessage[]) => Promise<void>,
  onError: (error: unknown) => void,
) {
  let state: ChatUpdate = { code: '', messages: [], typing: [] };
  let typer: (isTyping: boolean) => void = () => {};
  const listeners = new Set<Listener>();
  const publish = () => listeners.forEach((listener) => listener(state));

  const add = (code: string, messages: ChatMessage[]) => {
    // Late results from a room that was left are dropped.
    if (code !== state.code) return;
    state = { ...state, messages: mergeMessages(state.messages, messages) };
    publish();
  };

  /** A message announced by the room, which may also be an old one that was just seen. */
  function arrive(code: string, message: ChatMessage) {
    if (code !== state.code) return;
    const known = state.messages.some(({ id }) => id === message.id);
    state = { ...state, messages: mergeMessages(state.messages, [message]) };
    const update = known ? state : { ...state, fresh: message };
    listeners.forEach((listener) => listener(update));
  }

  async function load() {
    const { code } = state;
    if (!code || !listeners.size) return;
    await fetch(code).then((messages) => add(code, messages)).catch(onError);
  }

  return {
    add,
    arrive,
    load,
    /** Pass an empty code after leaving. */
    setRoom(code: string) {
      if (code === state.code) return;
      state = { code, messages: [], typing: [] };
      publish();
    },
    setTyping(code: string, typing: string[]) {
      if (code !== state.code) return;
      state = { ...state, typing };
      publish();
    },
    /** How to tell the room that this person is typing. Set on each connection. */
    connectTyper(next: (isTyping: boolean) => void) {
      typer = next;
    },
    listen(listener: Listener) {
      listeners.add(listener);
      listener(state);
      void load();
      return {
        receive(signal: ChatSignal) {
          if (signal.type === 'typing') typer(signal.isTyping);
          else void markSeen(state.messages).catch(onError);
        },
        stop() {
          listeners.delete(listener);
          // A closed panel can't say that it stopped typing.
          typer(false);
        },
      };
    },
  };
}

export type ChatFeed = ReturnType<typeof createChatFeed>;
