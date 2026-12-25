import { describe, expect, it } from 'vitest';
import { panelParent } from '../src/panel/fullscreen';

const element = (tagName: string, shadowRoot: unknown = null) => ({ tagName, shadowRoot });
const page = element('HTML');

describe('fullscreen', () => {
  it('moves into a fullscreen player', () => {
    const player = element('DIV');
    expect(panelParent(player, page)).toBe(player);
  });

  it('stays on the page outside fullscreen, or when the element can’t show it', () => {
    expect(panelParent(null, page)).toBe(page);
    expect(panelParent(element('VIDEO'), page)).toBe(page);
    expect(panelParent(element('IFRAME'), page)).toBe(page);
    expect(panelParent(element('DIV', {}), page)).toBe(page);
  });
});
