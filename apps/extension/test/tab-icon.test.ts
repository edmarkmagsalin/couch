import { describe, expect, it } from 'vitest';
import { createTabIcon, GREY_ICON, RED_ICON } from '../src/tab-icon';

function setup() {
  const state = { tab: 1 as number | undefined, code: 'k7qx2m', problem: '' };
  const icons = new Map<number, unknown>();
  const paint = createTabIcon({
    readTab: async () => (state.tab === undefined ? undefined : { id: state.tab, publish: false }),
    status: () => ({ code: state.code, problem: state.problem, online: [], host: '' }),
    setIcon: async (tabId, path) => void icons.set(tabId, path),
  });
  return { state, icons, paint };
}

describe('toolbar icon colour', () => {
  it('is red on the syncing tab', async () => {
    const { icons, paint } = setup();
    await paint();
    expect(icons.get(1)).toBe(RED_ICON);
  });

  it('is grey in the lobby and during connection problems', async () => {
    const { state, icons, paint } = setup();
    state.code = '';
    await paint();
    expect(icons.get(1)).toBe(GREY_ICON);
    Object.assign(state, { code: 'k7qx2m', problem: 'Connection problem. Retrying.' });
    await paint();
    expect(icons.get(1)).toBe(GREY_ICON);
  });

  it('turns the old tab grey when another tab takes over or syncing stops', async () => {
    const { state, icons, paint } = setup();
    await paint();
    state.tab = 2;
    await paint(1, 2);
    expect([icons.get(1), icons.get(2)]).toEqual([GREY_ICON, RED_ICON]);
    state.tab = undefined;
    await paint(2);
    expect(icons.get(2)).toBe(GREY_ICON);
  });
});
