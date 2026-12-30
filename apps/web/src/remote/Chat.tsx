import { reactToMessage, sendMessage, type ChatMessage, type Membership } from '@couch/core';
import { Button, Card, ChatView, EmojiBar, newMessageId } from '@couch/ui';
import { Timer } from 'lucide-react';
import { useState } from 'react';
import { getClient } from './client';

interface ChatProps {
  membership: Membership;
  messages: ChatMessage[];
  typing: string[];
  setTyping: (isTyping: boolean) => void;
  onSync: (username: string) => void;
  onCheckTimes: () => void;
  /** Not connected yet, or a check is already running. */
  checkDisabled: boolean;
}

export function Chat({ membership, onCheckTimes, checkDisabled, ...props }: ChatProps) {
  const [problem, setProblem] = useState('');
  // Nothing waits for this, so reactions can be tapped one after another.
  const react = (text: string) => {
    setProblem('');
    void sendMessage(getClient(), membership, { id: newMessageId(), text, replyTo: null })
      .catch(() => setProblem('Message not sent. Try again.'));
  };

  const reactTo = (message: ChatMessage, emoji: string | null) => {
    setProblem('');
    void reactToMessage(getClient(), membership.code, message.id!, emoji)
      .catch(() => setProblem('Reaction not saved. Try again.'));
  };

  return (
    <Card>
      {problem && <output className="text-sm text-destructive">{problem}</output>}
      <ChatView
        {...props}
        username={membership.username}
        onReact={reactTo}
        onSend={(message) => sendMessage(getClient(), membership, message)}
        actions={(
          <>
            <EmojiBar onPick={react} />
            <Button
              variant="glass" size="icon" className="size-9 shrink-0" disabled={checkDisabled}
              aria-label="Check playback times" title="Check playback times" onClick={onCheckTimes}
            >
              <Timer aria-hidden="true" />
            </Button>
          </>
        )}
      />
    </Card>
  );
}
