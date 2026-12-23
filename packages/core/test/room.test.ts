import { describe, expect, it } from 'vitest';
import { createRoomCode, listUsernames, normalizeRoomCode, resolveHost, type Participant } from '../src';

const person = (id: string, username: string): Participant => ({ id, username, clientType: 'extension' });
const people = [person('1', 'Ana'), person('2', 'Ben'), person('3', 'Ben')];

describe('room', () => {
  it('creates and normalizes codes', () => {
    expect(createRoomCode()).toMatch(/^[a-z0-9]{6}$/);
    expect(normalizeRoomCode(' K7QX2M ')).toBe('k7qx2m');
  });

  it('lists unique users, host first', () => {
    expect(listUsernames(people, 'Ben')).toEqual(['Ben', 'Ana']);
  });

  it('reassigns the host only when all their devices leave', () => {
    expect(resolveHost(people, 'Ben')).toBe('Ben');
    expect(resolveHost(people, 'Cy')).toBe('Ana');
    expect(resolveHost([], 'Ana')).toBeNull();
  });
});
