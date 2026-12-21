import { describe, expect, it } from 'vitest';

import { combineLatest } from '@/shared/lib/async-streams';
import { ObservedValue } from '@/shared/lib/observed-value';

import { collect, waitUntil } from '../../../tests/collect';

async function* of<T>(...items: T[]): AsyncGenerator<T> {
  for (const item of items) {
    yield await Promise.resolve(item);
  }
}

describe('combineLatest', () => {
  it('emits once both have a value, then on each new value of either', async () => {
    const a = new ObservedValue('a1');
    const b = new ObservedValue(1);
    const seen = collect(
      combineLatest(
        (s) => a.watch(s),
        (s) => b.watch(s),
      ),
    );
    await waitUntil(() => seen.values.length === 1);
    b.set(2);
    await waitUntil(() => seen.values.length === 2);
    a.set('a2');
    await waitUntil(() => seen.values.length === 3);
    await seen.stop();
    expect(seen.values).toEqual([
      ['a1', 1],
      ['a1', 2],
      ['a2', 2],
    ]);
  });

  it('ends when both sources end and emits nothing when one never had a value', async () => {
    const all: unknown[] = [];
    for await (const pair of combineLatest(
      () => of(1),
      () => of('x', 'y'),
    )) {
      all.push(pair);
    }
    expect(all.at(-1)).toEqual([1, 'y']);
    const none: unknown[] = [];
    for await (const pair of combineLatest(
      () => of(1),
      () => of<string>(),
    )) {
      none.push(pair);
    }
    expect(none).toEqual([]);
  });

  it('fails when a source fails', async () => {
    async function* broken(): AsyncGenerator<number> {
      yield await Promise.reject(new Error('boom'));
    }
    await expect(
      (async () => {
        for await (const pair of combineLatest(
          (s) => new ObservedValue(1).watch(s),
          () => broken(),
        )) {
          expect(pair).toBeDefined();
        }
      })(),
    ).rejects.toThrow('boom');
  });

  it('stops both sources at once when the consumer leaves, with no further change', async () => {
    const a = new ObservedValue(1);
    const b = new ObservedValue(2);
    const ended: string[] = [];
    async function* tracked(tag: string, cell: ObservedValue<number>, signal: AbortSignal) {
      try {
        yield* cell.watch(signal);
      } finally {
        ended.push(tag);
      }
    }
    for await (const pair of combineLatest(
      (s) => tracked('a', a, s),
      (s) => tracked('b', b, s),
    )) {
      expect(pair).toHaveLength(2);
      break;
    }
    await waitUntil(() => ended.length === 2);
    expect(ended.sort()).toEqual(['a', 'b']);
  });
});
