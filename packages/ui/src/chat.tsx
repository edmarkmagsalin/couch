import { MESSAGE_MAX_LENGTH, type ChatMessage, type OutgoingMessage } from '@couch/core';
import { Send, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from './components/button';
import { Input } from './components/input';
import { cn } from './lib/cn';
import { Messages } from './messages';

// `crypto.randomUUID` is missing on plain http, such as a phone testing over the LAN.
export const newMessageId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export interface ChatViewProps {
  username: string;
  messages: ChatMessage[];
  typing?: string[];
  setTyping?: (isTyping: boolean) => void;
  /** Rejects when the message wasn't sent. */
  onSend: (message: OutgoingMessage) => Promise<void>;
  /** Leave out to hide the sync button on position checks. */
  onSync?: (username: string) => void;
  /** Leave out to hide reactions. `null` removes this person’s. */
  onReact?: (message: ChatMessage, emoji: string | null) => void;
  /** Leave out to show video times as plain text. */
  onSeek?: (seconds: number) => void;
  /** Extra buttons above the composer. */
  actions?: ReactNode;
  className?: string;
  logClassName?: string;
}

/** The message list and composer. */
export function ChatView({
  username, messages, typing = [], setTyping, onSend, onSync, onReact, onSeek, actions, className, logClassName,
}: ChatViewProps) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // Kept until the message arrives, so a retry can't post it twice.
  const id = useRef('');
  const input = useRef<HTMLInputElement>(null);

  function change(value: string) {
    setText(value);
    id.current = '';
    setTyping?.(value.trim() !== '');
  }

  async function send() {
    if (sending || !text.trim()) return;
    setSending(true);
    setError('');
    id.current ||= newMessageId();
    try {
      await onSend({
        id: id.current,
        text,
        replyTo: replyTo?.id ? { id: replyTo.id, sender: replyTo.sender, text: replyTo.text } : null,
      });
      change('');
      setReplyTo(null);
    } catch {
      setError('Message not sent. Try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Messages
        className={logClassName}
        messages={messages}
        username={username}
        onSync={onSync}
        onReact={onReact}
        onSeek={onSeek}
        typing={typing.length ? `${typing.join(', ')} ${typing.length > 1 ? 'are' : 'is'} typing...` : ''}
        onReply={(message) => {
          id.current = '';
          setReplyTo(message);
          input.current?.focus();
        }}
      />
      <output className="text-sm text-muted-foreground empty:sr-only">{error || null}</output>
      {replyTo && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">Replying to {replyTo.sender}: {replyTo.text}</span>
          <Button variant="ghost" size="icon" aria-label="Cancel reply" onClick={() => setReplyTo(null)}>
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
      {actions && <div className="flex justify-end gap-2">{actions}</div>}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <Input
          ref={input} aria-label="Message" placeholder="Message" autoComplete="off"
          maxLength={MESSAGE_MAX_LENGTH} readOnly={sending}
          value={text} onChange={(event) => change(event.target.value)}
        />
        <Button type="submit" size="icon" aria-label="Send" disabled={sending}>
          <Send aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
