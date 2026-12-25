import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaver, type SaveBody, type SaveResult, type SaveState } from '../src/editor/save';
import { doc, paragraph } from './documents';

const text = (value: string) => doc(paragraph('p1', value));
const saved = (revision: number): SaveResult => ({ revision, scopeRevision: 1 });

let sent: SaveBody[];
let states: SaveState[];
let store: Map<string, string>;
let answers: ((body: SaveBody) => SaveResult | Promise<SaveResult>)[];

const saver = () =>
  createSaver({
    from: { revision: 1, scopeRevision: 1 },
    send: async (body) => {
      sent.push(body);
      const answer = answers.shift();
      return answer ? answer(body) : saved(body.revision + 1);
    },
    keep: (body) => (body ? store.set('mine', JSON.stringify(body)) : store.delete('mine')),
    onState: (state) => states.push(state),
  });

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  states = [];
  store = new Map();
  answers = [];
});

describe('automatic saving', () => {
  it('saves one second after the last change', async () => {
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(900);
    mine.changed(text('ab'), 'Shop');
    await vi.advanceTimersByTimeAsync(900);
    expect(sent).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(100);
    expect(sent).toEqual([{ revision: 1, scopeRevision: 1, title: 'Shop', content: text('ab') }]);
    expect(states.at(-1)).toBe('saved');
  });

  it('saves while somebody writes for a long time without a pause', async () => {
    const mine = saver();
    for (let i = 0; i < 40; i++) {
      mine.changed(text(`a${i}`), 'Shop');
      await vi.advanceTimersByTimeAsync(300);
    }
    expect(sent.length).toBeGreaterThan(0);
  });

  it('keeps each change in the browser at once, until the server has it', async () => {
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    expect(store.get('mine')).toContain('"text":"a"');
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.size).toBe(0);
  });

  it('never sends two saves at the same time, and sends the change between them next', async () => {
    let finish = (_: SaveResult) => {};
    answers = [() => new Promise((resolve) => (finish = resolve))];
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(1000);
    mine.changed(text('ab'), 'Shop');
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    finish(saved(2));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.size).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent[1]).toMatchObject({ revision: 2, content: text('ab') });
    expect(store.size).toBe(0);
  });

  it('tries again after 2, 4, 8, 16 and then 30 seconds', async () => {
    answers = Array.from({ length: 6 }, () => () => 'offline' as const);
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(1000);
    expect(states.at(-1)).toBe('offline');
    for (const [index, seconds] of [2, 4, 8, 16, 30, 30].entries()) {
      await vi.advanceTimersByTimeAsync(seconds * 1000 - 1);
      expect(sent).toHaveLength(index + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(sent).toHaveLength(index + 2);
    }
    expect(states.at(-1)).toBe('saved');
  });

  it('tries at once when it is asked to, such as when the connection is back', async () => {
    answers = [() => 'offline'];
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(1000);
    await mine.flush();
    expect(sent).toHaveLength(2);
    expect(states.at(-1)).toBe('saved');
  });

  it('stops after a conflict and keeps the text', async () => {
    answers = [
      () => ({
        conflict: { revision: 5, scopeRevision: 1, title: 'Shop', content: text('other') },
      }),
    ];
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(1000);
    expect(states.at(-1)).toBe('conflict');
    mine.changed(text('ab'), 'Shop');
    await vi.advanceTimersByTimeAsync(60_000);
    await mine.flush();
    expect(sent).toHaveLength(1);
    expect(store.get('mine')).toContain('"text":"ab"');
  });

  it('sees that the server has the text when only the answer was lost', async () => {
    answers = [
      () => 'offline',
      () => ({ conflict: { revision: 2, scopeRevision: 1, title: 'Shop', content: text('a') } }),
    ];
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(1000);
    mine.changed(text('ab'), 'Shop');
    await vi.advanceTimersByTimeAsync(4000);
    expect(sent.at(-1)).toMatchObject({ revision: 2, content: text('ab') });
    expect(states).not.toContain('conflict');
    expect(states.at(-1)).toBe('saved');
  });

  it.each(['signed-out', 'refused'] as const)('says "%s" and keeps the text', async (answer) => {
    answers = [() => answer];
    const mine = saver();
    mine.changed(text('a'), 'Shop');
    await vi.advanceTimersByTimeAsync(1000);
    expect(states.at(-1)).toBe(answer);
    expect(store.size).toBe(1);
  });
});
