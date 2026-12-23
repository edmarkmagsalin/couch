import { describe, expect, it } from 'vitest';
import { toShadowCss } from '../src/shadow-css';

describe('toShadowCss', () => {
  it('turns rem into px', () => {
    expect(toShadowCss('a{margin:.25rem 1rem}')).toBe('a{margin:4px 16px}');
  });

  it('sets the defaults that @property would have set', () => {
    const css = '@property --tw-border-style{syntax:"*";inherits:false;initial-value:solid}';
    expect(toShadowCss(css)).toContain('{--tw-border-style:solid;}');
  });
});
