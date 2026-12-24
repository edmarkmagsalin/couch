import { sendMessage, type ChatMessage, type Membership } from '@couch/core';
import { Card, ChatView } from '@couch/ui';
import { getClient } from './client';

interface ChatProps {
  membership: Membership;
  messages: ChatMessage[];
  typing: string[];
  setTyping: (isTyping: boolean) => void;
  onSync: (username: string) => void;
}

export function Chat({ membership, ...props }: ChatProps) {
  return (
    <Card>
      <ChatView
        {...props}
        username={membership.username}
        onSend={(message) => sendMessage(getClient(), membership, message)}
      />
    </Card>
  );
}
