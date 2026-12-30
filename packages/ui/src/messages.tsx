import { isEmojiOnly, REACTIONS, splitLinks, splitTimestamps, type ChatMessage } from '@couch/core';
import { Reply } from 'lucide-react';
import { Fragment, useEffect, useRef } from 'react';
import { Button } from './components/button';
import { cn } from './lib/cn';
import { ReactionPicker } from './reaction-picker';

interface MessagesProps {
  messages: ChatMessage[];
  username: string;
  onReply: (message: ChatMessage) => void;
  onSync?: (username: string) => void;
  /** Leave out to hide reactions. `null` removes this person’s. */
  onReact?: (message: ChatMessage, emoji: string | null) => void;
  /** Leave out to show video times as plain text. */
  onSeek?: (seconds: number) => void;
  /** Who is typing, shown as the last item. */
  typing?: string;
  className?: string;
}

/** Message text with clickable links and, when seeking is offered, video times. */
function rich(text: string, onSeek?: (seconds: number) => void) {
  // Links are cut out first, so a time inside an address stays part of it.
  return splitLinks(text).map(({ text: part, url }, index) => (url ? (
    <a key={index} href={url} target="_blank" rel="noopener noreferrer" className="underline [overflow-wrap:anywhere]">{part}</a>
  ) : <Fragment key={index}>{timed(part, onSeek)}</Fragment>));
}

function timed(text: string, onSeek?: (seconds: number) => void) {
  if (!onSeek) return text;
  return splitTimestamps(text).map(({ text: part, seconds }, index) => (seconds === undefined ? part : (
    <button
      key={index} type="button" title={`Move the room to ${part}`}
      className="cursor-pointer font-bold underline" onClick={() => onSeek(seconds)}
    >
      {part}
    </button>
  )));
}

export function Messages({ messages, username, onReply, onReact, onSync, onSeek, typing, className }: MessagesProps) {
  const log = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lastId]);

  // Follows the typing line only when already at the end, so reading older messages isn't interrupted.
  useEffect(() => {
    const element = log.current;
    if (!element || !typing) return;
    if (element.scrollHeight - element.scrollTop - element.clientHeight < 80) element.scrollTop = element.scrollHeight;
  }, [typing]);

  // Likewise for a reaction under the newest message.
  const lastReactions = messages.at(-1)?.reactions?.length;
  useEffect(() => {
    const element = log.current;
    if (!element || !lastReactions) return;
    if (element.scrollHeight - element.scrollTop - element.clientHeight < 80) element.scrollTop = element.scrollHeight;
  }, [lastReactions]);

  return (
    <div ref={log} data-chat-log className={cn(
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
              <p className="text-sm whitespace-pre-line text-muted-foreground">{rich(message.text, onSeek)}</p>
              {target && onSync && <Button onClick={() => onSync(target)}>Sync everyone to {target}</Button>}
            </div>
          );
        }
        const mine = message.sender === username;
        const seen = message.seenBy?.filter((name) => name !== username) ?? [];
        const emoji = isEmojiOnly(message.text);
        // As in v1.18: lone emoji have no bubble, unless they answer a message.
        const bare = emoji && !message.replyTo;
        const react = message.id && onReact ? (next: string | null) => onReact(message, next) : undefined;
        const own = message.reactions?.find((reaction) => reaction.username === username)?.emoji;
        const reply = (
          <Button
            variant="ghost" size="icon" className={cn(react && 'size-7 [&_svg]:size-4')}
            aria-label={`Reply to ${mine ? 'yourself' : message.sender}`} onClick={() => onReply(message)}
          >
            <Reply aria-hidden="true" />
          </Button>
        );
        return (
          <div key={message.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
            <div className={cn('flex max-w-full items-center gap-0.5 items-end', mine && 'flex-row-reverse')}>
              <div
                className={cn(
                  'min-w-0 break-words whitespace-pre-wrap',
                  !bare && 'rounded-xl px-3 py-1.5',
                  !bare && (mine ? 'bg-primary text-primary-foreground' : 'bg-secondary'),
                )}
              >
                {!mine && <span className="block text-xs font-semibold">{message.sender}</span>}
                {message.replyTo && (
                  <span className="block border-l-2 border-current pl-1.5 text-xs opacity-80">
                    {message.replyTo.sender}: {message.replyTo.text}
                  </span>
                )}
                {emoji ? <span className="block text-[32px] leading-tight">{message.text}</span> : rich(message.text, onSeek)}
              </div>
              {react ? (
                <div className="flex shrink-0 flex-col">
                  {reply}
                  <ReactionPicker mine={own} onPick={react} />
                </div>
              ) : reply}
            </div>
            {!!message.reactions?.length && (
              <div className={cn('mt-0.5 flex flex-wrap gap-1', mine && 'justify-end')}>
                {REACTIONS.map((option) => {
                  const names = message.reactions!.filter((reaction) => reaction.emoji === option).map((reaction) => reaction.username);
                  if (!names.length) return null;
                  return (
                    <Button
                      key={option} variant="glass" className="h-6 gap-1 rounded-full px-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary/15"
                      title={names.join(', ')} aria-label={`${option} from ${names.join(', ')}`} aria-pressed={option === own}
                      disabled={!react} onClick={() => react?.(option === own ? null : option)}
                    >
                      {option} {names.length}
                    </Button>
                  );
                })}
              </div>
            )}
            {mine && (
              <span className="text-xs text-muted-foreground">
                {seen.length ? `Seen by ${seen.join(', ')}` : 'Sent'}
              </span>
            )}
          </div>
        );
      })}
      {/* Stays mounted so screen readers hear it. Takes no space while empty. */}
      <output className="w-fit shrink-0 rounded-xl bg-secondary px-3 py-1.5 text-sm text-muted-foreground empty:sr-only">
        {typing || null}
      </output>
    </div>
  );
}
