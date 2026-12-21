import { describe, expect, it } from 'vitest';

import { ObservedValue } from '@/shared/lib/observed-value';

import { collect, settle, waitUntil } from '../../../tests/collect';

describe('ObservedValue', () => {
  it('yields the value now, then each change, and not an equal value', async () => {
    const cell = new ObservedValue(1);
    const seen = collect(cell.watch());
    await waitUntil(() => seen.values.length === 1);
    cell.set(1);
    cell.set(2);
    await waitUntil(() => seen.values.length === 2);
    await seen.stop();
    expect(seen.values).toEqual([1, 2]);
  });

  it('conflates changes that land while the consumer is busy into the latest', async () => {
    const cell = new ObservedValue('a');
    const seen: string[] = [];
    for await (const value of cell.watch()) {
      seen.push(value);
      if (value === 'a') {
        cell.set('b');
        cell.set('c');
      } else {
        break;
      }
    }
    expect(seen).toEqual(['a', 'c']);
  });
});

describe('ObservedValue.watch abort', () => {
  it('releases a waiting watcher at once when its signal aborts, with no change', async () => {
    const cell = new ObservedValue(0);
    const controller = new AbortController();
    const seen = collect(cell.watch(controller.signal));
    await waitUntil(() => seen.values.length === 1);
    controller.abort();
    await settle();
    cell.set(1);
    await settle();
    expect(seen.values).toEqual([0]);
  });
});
