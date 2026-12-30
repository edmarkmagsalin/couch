import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RoomQr } from '../src/panel/RoomQr';

describe('remote QR code', () => {
  it('shows the full link with a button to copy it', () => {
    const link = 'https://couch.salikop.com/remote?username=Ana&roomCode=k7qx2m';
    const html = renderToStaticMarkup(createElement(RoomQr, { link, username: 'Ana', onClose: () => {} }));
    expect(html).toContain(`>${link.replace('&', '&amp;')}</span>`);
    expect(html).toContain('aria-label="Copy remote link"');
  });
});
