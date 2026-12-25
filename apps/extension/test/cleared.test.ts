import { describe, expect, it } from 'vitest';
import { after, parseCleared, withCleared } from '../src/panel/cleared';

describe('cleared chat', () => {
  it('ignores anything not saved properly', () => {
    expect(parseCleared(undefined)).toEqual({});
    expect(parseCleared({ abc: 5, def: 'soon' })).toEqual({ abc: 5 });
  });

  it('keeps one time per room, and forgets it on undo', () => {
    const cleared = withCleared(withCleared({}, 'abc', 5), 'def', 6);
    expect(cleared).toEqual({ abc: 5, def: 6 });
    expect(withCleared(cleared, 'abc', 0)).toEqual({ def: 6 });
  });

  it('drops the oldest room past the limit', () => {
    let cleared = {};
    for (let room = 0; room < 25; room++) cleared = withCleared(cleared, `r${room}`, 1);
    expect(Object.keys(cleared)).toHaveLength(20);
    expect(cleared).not.toHaveProperty('r0');
  });

  it('shows only newer messages', () => {
    const messages = [1, 2, 3].map((time) => ({ sender: 'Ana', text: 'hi', time }));
    expect(after(messages, 2).map(({ time }) => time)).toEqual([3]);
  });
});
