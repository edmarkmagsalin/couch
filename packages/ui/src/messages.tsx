import type { ChatMessage } from '@couch/core';
import { Reply } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from './components/button';
import { cn } from './lib/cn';

interface MessagesProps {
  messages: ChatMessage[];
  username: string;
  onReply: (message: ChatMessage) => void;
  onSync?: (username: string) => void;
  className?: string;
}

export function Messages({ messages, username, onReply, onSync, className }: MessagesProps) {
  const log = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lastId]);

  return (
    <div ref={log} className={cn(
        'flex h-80 flex-col gap-2 overflow-y-auto',
        // A thin see-through scrollbar, on no track.
        '[scrollbar-width:thin] [scrollbar-color:color-mix(in_srgb,var(--muted-foreground)_40%,transparent)_transparent]',
        className,
      )}>
      {messages.map((message) => {
        if (message.sender === 'System') {
          const target = message.positionCheck?.syncTarget;
          return (
            <div key={message.id} className="flex flex-col items-center gap-1 text-center">
              <p className="text-sm whitespace-pre-line text-muted-foreground">{message.text}</p>
              {target && onSync && <Button onClick={() => onSync(target)}>Sync everyone to {target}</Button>}
            </div>
          );
        }
        const mine = message.sender === username;
        const seen = message.seenBy?.filter((name) => name !== username) ?? [];
        return (
          <div key={message.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
            <div className={cn('flex max-w-full items-center gap-0.5', mine && 'flex-row-reverse')}>
              <div
                className={cn(
                  'min-w-0 rounded-xl px-3 py-1.5 break-words whitespace-pre-wrap',
                  mine ? 'bg-primary text-primary-foreground' : 'bg-secondary',
                )}
              >
                {!mine && <span className="block text-xs font-semibold">{message.sender}</span>}
                {message.replyTo && (
                  <span className="block border-l-2 border-current pl-1.5 text-xs opacity-80">
                    {message.replyTo.sender}: {message.replyTo.text}
                  </span>
                )}
                {message.text}
              </div>
              <Button
                variant="ghost" size="icon" aria-label={`Reply to ${mine ? 'yourself' : message.sender}`}
                onClick={() => onReply(message)}
              >
                <Reply aria-hidden="true" />
              </Button>
            </div>
            {mine && (
              <span className="text-xs text-muted-foreground">
                {seen.length ? `Seen by ${seen.join(', ')}` : 'Sent'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
