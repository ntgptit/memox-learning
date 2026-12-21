import { describe, expect, it } from 'vitest';

import { StateError } from '@/shared/errors/state-error';
import { firstValueOf } from '@/shared/lib/async-iterables';

describe('firstValueOf', () => {
  it('returns the first value and stops the source', async () => {
    let finished = false;
    async function* source() {
      try {
        yield await Promise.resolve(1);
        yield 2;
      } finally {
        finished = true;
      }
    }
    expect(await firstValueOf(source())).toBe(1);
    expect(finished).toBe(true);
  });

  it('throws StateError for an empty source', async () => {
    async function* empty(): AsyncGenerator<number> {
    }
    await expect(firstValueOf(empty())).rejects.toBeInstanceOf(StateError);
  });
});
