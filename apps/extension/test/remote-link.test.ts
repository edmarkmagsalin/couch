import { describe, expect, it } from 'vitest';
import { inviteCode, inviteLink, remoteLink } from '../src/panel/remote-link';

describe('remote link', () => {
  it('fills in the name and room', () => {
    expect(remoteLink('http://192.168.1.5:5173/', 'Ana B', 'k7qx2m'))
      .toBe('http://192.168.1.5:5173/remote?username=Ana+B&roomCode=k7qx2m');
  });

  it('is off without a usable web address', () => {
    expect(remoteLink(undefined, 'Ana', 'k7qx2m')).toBe(null);
    expect(remoteLink('not an address', 'Ana', 'k7qx2m')).toBe(null);
  });
});

describe('invite link', () => {
  it('adds the room to the page and reads it back', () => {
    const link = inviteLink('https://example.com/watch?v=1', 'abc123');
    expect(link).toBe('https://example.com/watch?v=1&roomCode=abc123');
    expect(inviteCode(link)).toBe('abc123');
    expect(inviteCode('https://example.com/?roomCode=nope!')).toBe('');
  });
});
