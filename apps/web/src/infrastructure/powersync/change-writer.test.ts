import { column, Table, UpdateType, type CrudEntry, type DBGetUtils } from '@powersync/web';
import { PostgrestError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import {
  createChangeWriter,
  type ReadTransactionRunner,
  type RemoteClient,
} from '@/infrastructure/powersync/change-writer';
import {
  rowSyncedTable,
  unitMemberSyncedTable,
  type SyncUnit,
  type UnitCall,
} from '@/infrastructure/powersync/synced-table';
import { UploadRejectedError } from '@/infrastructure/powersync/upload-rejection';

type ServerError = { code: string; message: string } | null;
type Sent =
  | { kind: 'upsert'; table: string; row: Record<string, unknown> }
  | { kind: 'update'; table: string; changes: Record<string, unknown>; id: unknown }
  | { kind: 'delete'; table: string; id: unknown }
  | { kind: 'rpc'; fn: string; args: unknown };

function fakeClient(errorFor: (sent: Sent) => ServerError = () => null) {
  const sent: Sent[] = [];
  const reply = (entry: Sent) => {
    sent.push(entry);
    const error = errorFor(entry);
    return Promise.resolve({
      error: error === null ? null : new PostgrestError({ ...error, details: '', hint: '' }),
    });
  };
  const client = {
    from: (table: string) => ({
      upsert: (row: Record<string, unknown>) => reply({ kind: 'upsert', table, row }),
      update: (changes: Record<string, unknown>) => ({
        eq: (_column: string, id: unknown) => reply({ kind: 'update', table, changes, id }),
      }),
      delete: () => ({
        eq: (_column: string, id: unknown) => reply({ kind: 'delete', table, id }),
      }),
    }),
    rpc: (fn: string, args: unknown) => reply({ kind: 'rpc', fn, args }),
  } as unknown as RemoteClient;
  return { client, sent };
}

const decks = rowSyncedTable(
  'decks',
  new Table({
    owner_id: column.text,
    name: column.text,
    created_at: column.text,
    updated_at: column.text,
  }),
  {
    upload: ['owner_id', 'name', 'created_at'],
    immutable: ['owner_id', 'created_at'],
  },
);

function unit(read: (key: string) => Promise<UnitCall | null>): SyncUnit {
  return {
    name: 'progress',
    keyOf: (entry) =>
      entry.table === 'progress'
        ? entry.id
        : ((entry.opData?.card_id as string | undefined) ?? null),
    read: (_context, key) => read(key),
  };
}

const database: ReadTransactionRunner = {
  readTransaction: (callback) => callback({} as DBGetUtils),
};

function entry(
  table: string,
  op: UpdateType,
  id: string,
  opData?: Record<string, unknown>,
): CrudEntry {
  return { table, op, id, opData, clientId: 1 } as unknown as CrudEntry;
}

describe('createChangeWriter', () => {
  it('upserts a put with its upload columns only, keeping a retried insert idempotent', async () => {
    const { client, sent } = fakeClient();
    await createChangeWriter(client, [decks]).applyTransaction(database, [
      entry('decks', UpdateType.PUT, 'd1', {
        owner_id: 'u1',
        name: 'Verbs',
        created_at: 't0',
        updated_at: 'server',
      }),
    ]);
    expect(sent).toEqual([
      {
        kind: 'upsert',
        table: 'decks',
        row: { owner_id: 'u1', name: 'Verbs', created_at: 't0', id: 'd1' },
      },
    ]);
  });

  it('sends a patch without immutable columns, and nothing when only those changed', async () => {
    const { client, sent } = fakeClient();
    const writer = createChangeWriter(client, [decks]);
    await writer.applyTransaction(database, [
      entry('decks', UpdateType.PATCH, 'd1', { name: 'Nouns', owner_id: 'u2' }),
    ]);
    await writer.applyTransaction(database, [
      entry('decks', UpdateType.PATCH, 'd1', { created_at: 't9' }),
    ]);
    expect(sent).toEqual([
      { kind: 'update', table: 'decks', changes: { name: 'Nouns' }, id: 'd1' },
    ]);
  });

  it('deletes by id', async () => {
    const { client, sent } = fakeClient();
    await createChangeWriter(client, [decks]).applyTransaction(database, [
      entry('decks', UpdateType.DELETE, 'd1'),
    ]);
    expect(sent).toEqual([{ kind: 'delete', table: 'decks', id: 'd1' }]);
  });

  it('rejects a table that is not declared', async () => {
    const { client } = fakeClient();
    await expect(
      createChangeWriter(client, [decks]).applyTransaction(database, [
        entry('tasks', UpdateType.PUT, 't1'),
      ]),
    ).rejects.toBeInstanceOf(UploadRejectedError);
  });

  it('turns a permanent PostgREST error into a rejection and rethrows a retryable one', async () => {
    const permanent = fakeClient(() => ({ code: '23503', message: 'foreign key' }));
    await expect(
      createChangeWriter(permanent.client, [decks]).applyTransaction(database, [
        entry('decks', UpdateType.PUT, 'd1'),
      ]),
    ).rejects.toMatchObject({
      name: 'UploadRejectedError',
      code: '23503',
      table: 'decks',
      rowId: 'd1',
    });

    const retryable = fakeClient(() => ({ code: 'PGRST301', message: 'jwt expired' }));
    const error = await createChangeWriter(retryable.client, [decks])
      .applyTransaction(database, [entry('decks', UpdateType.PUT, 'd1')])
      .catch((caught: unknown) => caught);
    expect(error).not.toBeInstanceOf(UploadRejectedError);
    expect(error).toMatchObject({ code: 'PGRST301' });
  });

  it('collapses a unit into one call, sent after the transaction row changes', async () => {
    const { client, sent } = fakeClient();
    const progress = unit((key) =>
      Promise.resolve({ fn: 'save_card_progress', args: { p_card_id: key } }),
    );
    const tables = [
      decks,
      unitMemberSyncedTable('progress', new Table({ box_id: column.text }), progress),
      unitMemberSyncedTable('marks', new Table({ card_id: column.text }), progress),
    ];
    await createChangeWriter(client, tables).applyTransaction(database, [
      entry('progress', UpdateType.PATCH, 'c1', { box_id: 'b2' }),
      entry('marks', UpdateType.PUT, 'm1', { card_id: 'c1' }),
      entry('decks', UpdateType.PUT, 'd1', { name: 'x' }),
    ]);
    expect(sent.map((item) => item.kind)).toEqual(['upsert', 'rpc']);
    expect(sent[1]).toEqual({ kind: 'rpc', fn: 'save_card_progress', args: { p_card_id: 'c1' } });
  });

  it('skips a unit change that names no unit and a unit that is gone locally', async () => {
    const { client, sent } = fakeClient();
    const progress = unit(() => Promise.resolve(null));
    const tables = [unitMemberSyncedTable('marks', new Table({ card_id: column.text }), progress)];
    await createChangeWriter(client, tables).applyTransaction(database, [
      entry('marks', UpdateType.DELETE, 'm1'),
      entry('marks', UpdateType.PUT, 'm2', { card_id: 'c9' }),
    ]);
    expect(sent).toEqual([]);
  });

  it('surfaces a unit that cannot be read as a rejection, never a retry', async () => {
    const { client } = fakeClient();
    const progress = unit(() => Promise.reject(new Error('no such column')));
    const tables = [unitMemberSyncedTable('marks', new Table({ card_id: column.text }), progress)];
    await expect(
      createChangeWriter(client, tables).applyTransaction(database, [
        entry('marks', UpdateType.PUT, 'm1', { card_id: 'c1' }),
      ]),
    ).rejects.toMatchObject({ name: 'UploadRejectedError', operation: 'read', rowId: 'c1' });
  });
});
