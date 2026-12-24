import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearRoom, readName, readRoom, saveRoom } from '../src/room-store';

function stubStorage() {
  const data: Record<string, unknown> = {};
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (key: string) => ({ [key]: data[key] }),
    set: async (values: object) => { Object.assign(data, values); },
    remove: async (key: string) => { delete data[key]; },
  } } });
  return data;
}

afterEach(() => vi.unstubAllGlobals());

describe('room store', () => {
  it('keeps the name after leaving', async () => {
    stubStorage();
    const room = { code: 'abc123', userId: 'u1', username: 'Ana', host: 'Ana' };
    await saveRoom(room);
    expect(await readRoom()).toEqual(room);
    await clearRoom();
    expect(await readRoom()).toBeNull();
    expect(await readName()).toBe('Ana');
  });

  it('ignores a broken value', async () => {
    stubStorage()['couch-room'] = 'nope';
    expect(await readRoom()).toBeNull();
  });
});
