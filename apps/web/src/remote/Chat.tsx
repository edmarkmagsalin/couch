import { MESSAGE_MAX_LENGTH, sendMessage, type ChatMessage, type Membership } from '@couch/core';
import { Button, Card, Input } from '@couch/ui';
import { Send, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { getClient } from './client';
import { Messages } from './Messages';

// `crypto.randomUUID` is missing on plain http, such as a phone testing over the LAN.
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

interface ChatProps {
  membership: Membership;
  messages: ChatMessage[];
  typing: string[];
  setTyping: (isTyping: boolean) => void;
  onSync: (username: string) => void;
}

export function Chat({ membership, messages, typing, setTyping, onSync }: ChatProps) {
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
    setTyping(value.trim() !== '');
  }

  async function send() {
    if (sending || !text.trim()) return;
    setSending(true);
    setError('');
    id.current ||= newId();
    try {
      await sendMessage(getClient(), membership, {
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
    <Card className="flex flex-col gap-2">
      <Messages
        messages={messages}
        username={membership.username}
        onSync={onSync}
        onReply={(message) => {
          id.current = '';
          setReplyTo(message);
          input.current?.focus();
        }}
      />
      <output className="min-h-5 text-sm text-muted-foreground">
        {error || (typing.length ? `${typing.join(', ')} ${typing.length > 1 ? 'are' : 'is'} typing...` : '')}
      </output>
      {replyTo && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">Replying to {replyTo.sender}: {replyTo.text}</span>
          <Button variant="ghost" size="icon" aria-label="Cancel reply" onClick={() => setReplyTo(null)}>
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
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
    </Card>
  );
}
