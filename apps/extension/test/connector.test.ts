import { describe, expect, it, vi } from 'vitest';
import { createConnector } from '../src/connector';

const room = (code: string) => ({ code, userId: 'u1', username: 'Ana', host: 'Ana' });

describe('connector', () => {
  it('connects once per room and closes the old one', async () => {
    const disconnect = vi.fn(async () => {});
    const connect = vi.fn(async () => ({ disconnect }));
    const sync = createConnector(connect, vi.fn());

    void sync(room('aaaaaa'));
    await sync(room('aaaaaa'));
    expect(connect).toHaveBeenCalledOnce();
    await sync(room('bbbbbb'));
    await sync(null);
    expect(disconnect).toHaveBeenCalledTimes(2);
  });

  it('tries again after a failure', async () => {
    const connect = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ disconnect: vi.fn() });
    const onError = vi.fn();
    const sync = createConnector(connect, onError);

    await sync(room('aaaaaa'));
    await sync(room('aaaaaa'));
    expect(connect).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledOnce();
  });
});
