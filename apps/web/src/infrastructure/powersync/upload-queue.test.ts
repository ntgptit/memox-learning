import type { CrudTransaction } from '@powersync/web';
import { describe, expect, it, vi } from 'vitest';

import { SqliteTestDatabase } from '../../../tests/sqlite-test-database';

import {
  countPendingUploads,
  createUploadQueue,
  type UploadQueueDatabase,
} from '@/infrastructure/powersync/upload-queue';
import { UploadRejectedError } from '@/infrastructure/powersync/upload-rejection';
import {
  publishUploadRejection,
  uploadRejectionOf,
} from '@/infrastructure/powersync/upload-rejections';

function fakeDatabase(pending: number, head: Partial<CrudTransaction> | null) {
  const complete = vi.fn(() => Promise.resolve());
  const database = {
    getOptional: () => Promise.resolve({ pending }),
    getAll: () => Promise.resolve([]),
    get: () => Promise.resolve({ pending }),
    getNextCrudTransaction: () =>
      Promise.resolve(head === null ? null : { crud: [], ...head, complete }),
  } as unknown as UploadQueueDatabase;
  return { database, complete };
}

describe('createUploadQueue', () => {
  it('counts pending changes', async () => {
    expect(await createUploadQueue(fakeDatabase(4, null).database).pendingCount()).toBe(4);
  });

  it('discards the rejected transaction only while it is the head of the queue', async () => {
    const head = fakeDatabase(1, { transactionId: 9 });
    expect(await createUploadQueue(head.database).discardRejectedTransaction(9)).toBe(true);
    expect(head.complete).toHaveBeenCalledOnce();

    const moved = fakeDatabase(1, { transactionId: 10 });
    expect(await createUploadQueue(moved.database).discardRejectedTransaction(9)).toBe(false);
    expect(moved.complete).not.toHaveBeenCalled();

    expect(
      await createUploadQueue(fakeDatabase(0, null).database).discardRejectedTransaction(9),
    ).toBe(false);
  });

  it('clears the published rejection only when it discards it', async () => {
    const rejection = new UploadRejectedError({
      table: 'decks',
      rowId: 'd1',
      operation: 'PUT',
      transactionId: 9,
    });
    const moved = fakeDatabase(1, { transactionId: 10 });
    publishUploadRejection(moved.database, rejection);
    await createUploadQueue(moved.database).discardRejectedTransaction(9);
    expect(uploadRejectionOf(moved.database).value).toBe(rejection);

    const head = fakeDatabase(1, { transactionId: 9 });
    publishUploadRejection(head.database, rejection);
    await createUploadQueue(head.database).discardRejectedTransaction(9);
    expect(uploadRejectionOf(head.database).value).toBeNull();
  });
});

describe('countPendingUploads', () => {
  it("counts the learner's queued changes but not the device logs waiting in the same queue", async () => {
    const database = new SqliteTestDatabase('CREATE TABLE ps_crud (id INTEGER PRIMARY KEY AUTOINCREMENT, tx_id INTEGER, data TEXT)');
    const queue = (type: string) => database.execute('INSERT INTO ps_crud (tx_id, data) VALUES (1, ?)', [JSON.stringify({ op: 'PUT', type, id: 'x', data: {} })]);
    await queue('decks');
    await queue('client_logs');
    await queue('client_logs');
    await queue('cards');
    const { sql } = countPendingUploads;
    expect(await database.getOptional<{ pending: number }>(sql)).toEqual({ pending: 2 });
  });
});
