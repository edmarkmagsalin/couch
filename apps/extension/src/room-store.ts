import type { Membership } from '@couch/core';
import { chromeStorage } from './storage';

const ROOM = 'couch-room';
const NAME = 'couch-name';

export async function readRoom(): Promise<Membership | null> {
  try {
    const room = JSON.parse((await chromeStorage.getItem(ROOM)) ?? 'null');
    return typeof room?.code === 'string' && typeof room.username === 'string' ? room : null;
  } catch {
    return null;
  }
}

export const readName = async () => (await chromeStorage.getItem(NAME)) ?? '';

export async function saveRoom(room: Membership): Promise<void> {
  await chromeStorage.setItem(NAME, room.username);
  await chromeStorage.setItem(ROOM, JSON.stringify(room));
}

export const clearRoom = () => chromeStorage.removeItem(ROOM);
