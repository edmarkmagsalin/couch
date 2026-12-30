import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Messages } from '@couch/ui';

describe('messages', () => {
  it('offers a sync only when a position check has a target', () => {
    const check = (id: string, syncTarget: string | null) => ({
      id, sender: 'System', text: 'Playback time check', time: 1,
      positionCheck: { heading: 'Playback time check', syncTarget, positions: [] },
    });
    const html = renderToStaticMarkup(
      <Messages username="Ben" onReply={() => {}} onSync={() => {}} messages={[check('1', 'Ana'), check('2', null)]} />,
    );
    expect(html.match(/Sync everyone to/g)).toHaveLength(1);
  });

  it('shows seen marks on own messages only, without the own name', () => {
    const html = renderToStaticMarkup(
      <Messages
        username="Ben"
        onReply={() => {}}
        onSync={() => {}}
        messages={[
          { id: '1', sender: 'Ana', text: 'Ready?', time: 1, seenBy: ['Ben'] },
          { id: '2', sender: 'Ben', text: 'Yes', time: 2, seenBy: ['Ben', 'Ana'] },
        ]}
      />,
    );
    expect(html).toContain('Seen by Ana<');
    expect(html.match(/Seen by/g)).toHaveLength(1);
  });

  it('shows who is typing as the last item in the log', () => {
    const html = renderToStaticMarkup(
      <Messages
        username="Ben"
        onReply={() => {}}
        typing="Ana is typing..."
        messages={[{ id: '1', sender: 'Ana', text: 'Ready?', time: 1 }]}
      />,
    );
    expect(html).toContain('Ana is typing...</output></div>');
    expect(html.indexOf('Ready?')).toBeLessThan(html.indexOf('Ana is typing...'));
  });

  it('counts reactions, and offers them on everything but system messages', () => {
    const html = renderToStaticMarkup(
      <Messages
        username="Ben"
        onReply={() => {}}
        onReact={() => {}}
        messages={[
          { id: '1', sender: 'System', text: 'Ana joined', time: 1 },
          { id: '2', sender: 'Ana', text: 'Ready?', time: 2, reactions: [{ username: 'Ben', emoji: '🔥' }, { username: 'Cy', emoji: '🔥' }] },
        ]}
      />,
    );
    expect(html.match(/Add reaction"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="🔥 from Ben, Cy"');
    expect(html).toContain('🔥 2');
  });

  it('opens links in a new tab, but not in quoted reply text', () => {
    const html = renderToStaticMarkup(
      <Messages
        username="Ben"
        onReply={() => {}}
        onSeek={() => {}}
        messages={[
          { id: '1', sender: 'System', text: 'See https://a.com', time: 1 },
          {
            id: '2', sender: 'Ana', text: 'At 1:05 see https://b.com/x?t=2:00', time: 2,
            replyTo: { id: '0', sender: 'Ben', text: 'https://quoted.com' },
          },
        ]}
      />,
    );
    expect(html.match(/<a href=/g)).toHaveLength(2);
    expect(html).toContain('href="https://b.com/x?t=2:00" target="_blank" rel="noopener noreferrer"');
    expect(html).not.toContain('href="https://quoted.com"');
    expect(html.match(/Move the room to/g)).toHaveLength(1);
  });
});
