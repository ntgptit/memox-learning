import type { DBGetUtils, QueryResult, SqlExecutor } from '@powersync/web';
import { describe, expect, it, vi } from 'vitest';

import {
  defineStatement,
  execute,
  jsonIds,
  queryAll,
  queryOptional,
  watchAll,
} from '@/infrastructure/powersync/sql-statement';

const select = defineStatement<[string, number], { id: string }>(`-- Decks of an owner.
-- ?1 owner id, ?2 maximum depth
SELECT id FROM decks WHERE owner_id = ?1 AND depth <= ?2;
`);

describe('defineStatement', () => {
  it('drops the leading comment and counts numbered parameters', () => {
    expect(select.sql).toBe('SELECT id FROM decks WHERE owner_id = ?1 AND depth <= ?2;');
    expect(select.parameterCount).toBe(2);
  });

  it('counts a parameter used twice once', () => {
    expect(defineStatement('SELECT ?1 WHERE a = ?1').parameterCount).toBe(1);
  });

  it.each([
    ['-- only a comment\n', 'empty'],
    ['SELECT 1; SELECT 2', 'one statement'],
    ['SELECT * FROM decks WHERE id = ?', 'bare'],
    ['SELECT ?1, ?3', '?2 is missing'],
  ])('refuses %j', (source, message) => {
    expect(() => defineStatement(source)).toThrow(RangeError);
    expect(() => defineStatement(source)).toThrow(message);
  });
});

describe('query helpers', () => {
  const rows = [{ id: 'd1' }];
  const getAll = vi.fn(() => Promise.resolve(rows));
  const getOptional = vi.fn(() => Promise.resolve(rows[0] ?? null));
  const context = { getAll, getOptional, get: vi.fn() } as unknown as DBGetUtils;

  it('binds the parameters in order', async () => {
    expect(await queryAll(context, select, ['owner-1', 3])).toEqual(rows);
    expect(getAll).toHaveBeenCalledWith(select.sql, ['owner-1', 3]);
    expect(await queryOptional(context, select, ['owner-1', 3])).toEqual({ id: 'd1' });
  });

  it('refuses the wrong number of parameters', () => {
    expect(() => queryAll(context, select, ['owner-1'] as unknown as [string, number])).toThrow(
      'takes 2 parameters, got 1',
    );
  });

  it('executes a write', async () => {
    const write = defineStatement<[string]>('DELETE FROM decks WHERE id = ?1');
    const executeSpy = vi.fn(() => Promise.resolve({ rowsAffected: 1 } as QueryResult));
    const executor = { execute: executeSpy } as unknown as SqlExecutor;
    await execute(executor, write, ['d1']);
    expect(executeSpy).toHaveBeenCalledWith('DELETE FROM decks WHERE id = ?1', ['d1']);
  });
});

describe('watchAll', () => {
  const statement = defineStatement<[string], { id: string }>(
    'SELECT id FROM decks WHERE owner_id = ?1',
  );

  function fakeWatch(results: unknown[]) {
    let closed = false;
    const watch = vi.fn(() =>
      (async function* () {
        await Promise.resolve();
        try {
          for (const rows of results) {
            yield { rows: { _array: rows as unknown[] } };
          }
        } finally {
          closed = true;
        }
      })(),
    );
    return { watch, isClosed: () => closed };
  }

  it('binds the parameters and yields the rows of each result', async () => {
    const database = fakeWatch([[{ id: 'd1' }], [{ id: 'd1' }, { id: 'd2' }]]);
    const seen: { id: string }[][] = [];
    for await (const rows of watchAll(database, statement, ['u1'])) {
      seen.push(rows);
    }
    expect(seen).toEqual([[{ id: 'd1' }], [{ id: 'd1' }, { id: 'd2' }]]);
    expect(database.watch).toHaveBeenCalledWith(statement.sql, ['u1'], {
      signal: expect.any(AbortSignal) as AbortSignal,
    });
  });

  it('yields an empty list for a result without rows', async () => {
    const database = {
      watch: () =>
        (async function* () {
          await Promise.resolve();
          yield {};
        })(),
    };
    for await (const rows of watchAll(database, statement, ['u1'])) {
      expect(rows).toEqual([]);
    }
  });

  it('stops the watch when the consumer leaves the loop', async () => {
    const database = fakeWatch([[{ id: 'd1' }], [{ id: 'd2' }]]);
    for await (const rows of watchAll(database, statement, ['u1'])) {
      expect(rows).toEqual([{ id: 'd1' }]);
      break;
    }
    expect(database.isClosed()).toBe(true);
  });

  function waitingWatch() {
    let ended = false;
    const watch = (_sql: string, _params?: unknown[], options?: { signal?: AbortSignal }) =>
      (async function* () {
        try {
          yield { rows: { _array: [{ id: 'd1' }] } };
          await new Promise<void>((resolve) => {
            options?.signal?.addEventListener(
              'abort',
              () => {
                resolve();
              },
              { once: true },
            );
          });
        } finally {
          ended = true;
        }
      })();
    return { watch, isEnded: () => ended };
  }

  it('ends the watch when the given signal aborts, with no change', async () => {
    const database = waitingWatch();
    const controller = new AbortController();
    const seen: unknown[] = [];
    const done = (async () => {
      for await (const rows of watchAll(database, statement, ['u1'], {
        signal: controller.signal,
      })) {
        seen.push(rows);
      }
    })();
    while (seen.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    controller.abort();
    await done;
    expect(seen).toEqual([[{ id: 'd1' }]]);
    expect(database.isEnded()).toBe(true);
  });

  it('does not start a watch for a signal that is already aborted', async () => {
    const database = waitingWatch();
    const watch = vi.spyOn(database, 'watch');
    const controller = new AbortController();
    controller.abort();
    const iterator = watchAll(database, statement, ['u1'], { signal: controller.signal });
    expect((await iterator.next()).done).toBe(true);
    expect(watch).not.toHaveBeenCalled();
  });

  it('refuses the wrong number of parameters', async () => {
    const iterator = watchAll(fakeWatch([]), statement, [] as unknown as [string]);
    await expect(iterator.next()).rejects.toThrow('takes 1 parameters, got 0');
  });
});

describe('jsonIds', () => {
  it('binds a set of ids as one JSON array parameter', () => {
    expect(jsonIds(['a', 'b'])).toBe('["a","b"]');
    expect(jsonIds(new Set(['x']))).toBe('["x"]');
    expect(jsonIds([])).toBe('[]');
  });
});
