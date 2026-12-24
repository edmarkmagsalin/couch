import type { ChatMessage, Membership, OutgoingMessage } from '@couch/core';
import { ChatView } from '@couch/ui';
import { useEffect, useRef, useState } from 'react';
import { CHAT_PORT, type ChatSignal, type ChatUpdate } from '../chat-feed';
import type { PanelReply, PanelRequest } from '../panel-messages';
import { NONE_UNREAD, summarize, unreadMessages, type Unread } from './unread';

async function send(message: OutgoingMessage) {
  const request: PanelRequest = { type: 'send', message };
  const reply: PanelReply = await chrome.runtime.sendMessage(request);
  if (reply.error) throw new Error(reply.error);
}

/** The service worker holds the connection; this only shows what it sends. */
export function PanelChat({ room, hidden, onUnread, onRemote }: {
  room: Membership;
  /** The panel is closed to its bubble. */
  hidden: boolean;
  onUnread: (unread: Unread) => void;
  onRemote: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState<string[]>([]);
  const link = useRef<chrome.runtime.Port | null>(null);
  const read = useRef(new Set<string>());

  const signal = (message: ChatSignal) => {
    try {
      link.current?.postMessage(message);
    } catch {
      // Disconnected: the port is about to be replaced.
    }
  };

  useEffect(() => {
    let port: chrome.runtime.Port | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    function connect() {
      // `id` is gone once the extension is reloaded or removed.
      if (stopped || !chrome.runtime?.id) return;
      port = chrome.runtime.connect({ name: CHAT_PORT });
      link.current = port;
      port.onMessage.addListener((update: ChatUpdate) => {
        if (update.code !== room.code) return;
        setMessages(update.messages);
        setTyping(update.typing);
      });
      // The service worker restarted: connect again.
      port.onDisconnect.addListener(() => {
        link.current = null;
        setTyping([]);
        timer = setTimeout(connect, 1_000);
      });
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      link.current = null;
      port?.disconnect();
    };
  }, [room.code]);

  // Messages count as seen only while they are on screen.
  useEffect(() => {
    if (hidden) return onUnread(summarize(unreadMessages(messages, room.username, read.current)));
    messages.forEach(({ id }) => id && read.current.add(id));
    onUnread(NONE_UNREAD);
    const seen = () => {
      if (document.visibilityState === 'visible' && messages.length) signal({ type: 'visible' });
    };
    seen();
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [messages, hidden]);

  // Leaving the room leaves nothing to read.
  useEffect(() => () => onUnread(NONE_UNREAD), []);

  return (
    <ChatView
      className="min-h-0 flex-1 px-2 pb-2" logClassName="h-auto min-h-0 flex-1"
      username={room.username} messages={messages}
      // Hidden command from v1.18: it shows the QR code and is never sent.
      onSend={async (message) => (message.text.trim() === '/remote' ? onRemote() : send(message))}
      typing={typing} setTyping={(isTyping) => signal({ type: 'typing', isTyping })}
    />
  );
}
