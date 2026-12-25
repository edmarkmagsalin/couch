import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Controls } from '../src/remote/Controls';
import type { Playback } from '../src/remote/usePlayback';

const render = (volume: number | null) => renderToStaticMarkup(
  <Controls playback={{ ready: true, playing: false, position: 65, volume, note: '' } as Playback} />,
);

describe('controls', () => {
  it('turns volume off without a video but keeps playback on', () => {
    const html = render(null);
    expect(html).toContain('value="1:05"');
    expect(html).toContain('to set its volume');
    expect(html).not.toMatch(/disabled="" aria-label="Play"|aria-label="Play"[^>]*disabled=""/);
    expect(render(0.4)).toContain('40%');
  });
});
