import type { ChatMessage, Membership, OutgoingMessage } from '@couch/core';
import { ChatView } from '@couch/ui';
import { useEffect, useState } from 'react';
import { CHAT_PORT, type ChatUpdate } from '../chat-feed';
import type { PanelReply, PanelRequest } from '../panel-messages';

async function send(message: OutgoingMessage) {
  const request: PanelRequest = { type: 'send', message };
  const reply: PanelReply = await chrome.runtime.sendMessage(request);
  if (reply.error) throw new Error(reply.error);
}

/** The service worker holds the connection; this only shows what it sends. */
export function PanelChat({ room }: { room: Membership }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    let port: chrome.runtime.Port | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    function connect() {
      // `id` is gone once the extension is reloaded or removed.
      if (stopped || !chrome.runtime?.id) return;
      port = chrome.runtime.connect({ name: CHAT_PORT });
      port.onMessage.addListener((update: ChatUpdate) => {
        if (update.code === room.code) setMessages(update.messages);
      });
      // The service worker restarted: connect again.
      port.onDisconnect.addListener(() => {
        timer = setTimeout(connect, 1_000);
      });
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      port?.disconnect();
    };
  }, [room.code]);

  return (
    <ChatView
      className="min-h-0 flex-1 px-2 pb-2" logClassName="h-auto min-h-0 flex-1"
      username={room.username} messages={messages} onSend={send}
    />
  );
}
