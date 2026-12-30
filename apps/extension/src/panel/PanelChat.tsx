import { after, parseSeekCommand, type ChatMessage, type Membership, type OutgoingMessage } from '@couch/core';
import { Button, ChatView, EmojiBar, newMessageId } from '@couch/ui';
import { Timer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CHAT_PORT, type ChatSignal, type ChatUpdate } from '../chat-feed';
import type { PanelReply, PanelRequest } from '../panel-messages';
import { fly, isReaction } from './reactions';
import { TuckedRow } from './tuck';
import { NONE_UNREAD, summarize, unreadMessages, type Unread } from './unread';

async function ask(request: PanelRequest) {
  const reply: PanelReply = await chrome.runtime.sendMessage(request);
  if (reply.error) throw new Error(reply.error);
}

const send = (message: OutgoingMessage) => ask({ type: 'send', message });

/** The service worker holds the connection; this only shows what it sends. */
export function PanelChat({ room, short, since, hidden, flying, onUnread, onLatest, onRemote }: {
  room: Membership;
  /** Tucks the emoji bar away. */
  short: boolean;
  /** Messages up to this time were cleared. `null` while it is being read. */
  since: number | null;
  /** The panel is closed. */
  hidden: boolean;
  /** Reactions fly over the video. */
  flying: boolean;
  onUnread: (unread: Unread) => void;
  /** The time of the newest message on show, or 0 when there is none. */
  onLatest: (time: number) => void;
  onRemote: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState<string[]>([]);
  // Read by the listener below, which outlives a change of the setting.
  const flies = useRef(flying);
  flies.current = flying;
  const link = useRef<chrome.runtime.Port | null>(null);
  const read = useRef(new Set<string>());
  const root = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function act(request: Extract<PanelRequest, { type: 'positions' | 'seek' }>) {
    setBusy(true);
    setProblem('');
    try {
      await ask(request);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const sync = (username: string) => void act({ type: 'positions', action: 'sync', username });
  // Not `act`: reactions can be tapped quickly, one after another.
  const react = (text: string) => {
    setProblem('');
    void send({ id: newMessageId(), text, replyTo: null }).catch((error: Error) => setProblem(error.message));
  };
  const reactTo = (message: ChatMessage, emoji: string | null) => {
    setProblem('');
    void ask({ type: 'react', id: message.id!, emoji }).catch(() => setProblem('Reaction not saved. Try again.'));
  };
  const seek = (seconds: number) => void act({ type: 'seek', seconds });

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
        const layer = root.current?.getRootNode();
        if (flies.current && layer && update.fresh && isReaction(update.fresh)) fly(layer, update.fresh.text.trim());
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

  const shown = since === null ? [] : after(messages, since);
  const latest = shown.at(-1)?.time ?? 0;
  useEffect(() => onLatest(latest), [latest]);

  // Messages count as seen only while they are on screen.
  useEffect(() => {
    if (hidden) return onUnread(summarize(unreadMessages(shown, room.username, read.current)));
    messages.forEach(({ id }) => id && read.current.add(id));
    onUnread(NONE_UNREAD);
    const seen = () => {
      if (document.visibilityState === 'visible' && messages.length) signal({ type: 'visible' });
    };
    seen();
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [messages, since, hidden]);

  // Leaving the room leaves nothing to read.
  useEffect(() => () => onUnread(NONE_UNREAD), []);

  const reactions = (
    <>
      <EmojiBar onPick={react} />
      <Button
        variant="glass" size="icon" className="size-8 shrink-0" disabled={busy} aria-label="Check playback times" title="Check playback times"
        onClick={() => void act({ type: 'positions', action: 'check' })}
      >
        <Timer aria-hidden="true" />
      </Button>
    </>
  );

  return (
    <div ref={root} className="flex min-h-0 flex-1 flex-col">
      {problem && <output className="px-3 pt-1 text-sm text-destructive">{problem}</output>}
      <ChatView
        className="min-h-0 flex-1 px-2 pb-2" logClassName="h-auto min-h-0 flex-1"
        username={room.username} messages={shown} onSync={sync} onSeek={seek} onReact={reactTo}
        actions={short ? <TuckedRow label="Show emoji bar">{reactions}</TuckedRow> : reactions}
        // Commands from v1.18, never sent: `/remote` shows the QR code, `/seek+m:ss` moves the room.
        onSend={async (message) => {
          if (message.text.trim() === '/remote') return onRemote();
          const seconds = parseSeekCommand(message.text);
          return seconds === null ? send(message) : seek(seconds);
        }}
        typing={typing} setTyping={(isTyping) => signal({ type: 'typing', isTyping })}
      />
    </div>
  );
}
