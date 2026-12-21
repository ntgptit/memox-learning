import { UpdateType, type CrudEntry, type DBGetUtils } from '@powersync/web';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import { reportError } from '@/infrastructure/errors/report-error';
import { StateError } from '@/shared/errors/state-error';
import { createLogger } from '@/shared/logging/logger';

import type { RowSyncedTable, SyncedTable, SyncUnit, UnitCall } from './synced-table';
import { isPermanentPostgrestError, UploadRejectedError } from './upload-rejection';

const log = createLogger('upload');

export type RemoteClient = Pick<SupabaseClient, 'from' | 'rpc'>;

export type ReadTransactionRunner = Readonly<{
  readTransaction: <T>(callback: (context: DBGetUtils) => Promise<T>) => Promise<T>;
}>;

export type ChangeWriter = Readonly<{
  applyTransaction: (database: ReadTransactionRunner, crud: readonly CrudEntry[]) => Promise<void>;
}>;

function raise(error: PostgrestError, table: string, rowId: string, operation: string): never {
  if (isPermanentPostgrestError(error.code)) {
    throw new UploadRejectedError({
      table,
      rowId,
      operation,
      code: error.code,
      message: error.message,
    });
  }
  throw error;
}

function pick(
  data: Readonly<Record<string, unknown>> | undefined,
  columns: ReadonlySet<string>,
): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const [column, value] of Object.entries(data ?? {})) {
    if (columns.has(column)) {
      picked[column] = value;
    }
  }
  return picked;
}

export function createChangeWriter(
  client: RemoteClient,
  tables: readonly SyncedTable[],
): ChangeWriter {
  const byName = new Map(tables.map((synced) => [synced.name, synced]));

  const sendRow = async (entry: CrudEntry, synced: RowSyncedTable): Promise<void> => {
    const remote = client.from(entry.table);
    const operation = entry.op;
    if (operation === UpdateType.PUT) {
      const { error } = await remote.upsert({
        ...pick(entry.opData, synced.uploadColumns),
        id: entry.id,
      });
      if (error !== null) {
        raise(error, entry.table, entry.id, operation);
      }
      return;
    }
    if (operation === UpdateType.PATCH) {
      const mutable = new Set(
        [...synced.uploadColumns].filter((column) => !synced.immutableColumns.has(column)),
      );
      const changes = pick(entry.opData, mutable);
      if (Object.keys(changes).length === 0) {
        return;
      }
      const { error } = await remote.update(changes).eq('id', entry.id);
      if (error !== null) {
        raise(error, entry.table, entry.id, operation);
      }
      return;
    }
    const { error } = await remote.delete().eq('id', entry.id);
    if (error !== null) {
      raise(error, entry.table, entry.id, operation);
    }
  };

  const applyRow = async (entry: CrudEntry): Promise<void> => {
    const synced = byName.get(entry.table);
    if (synced === undefined) {
      throw new UploadRejectedError({
        table: entry.table,
        rowId: entry.id,
        operation: entry.op,
        message: 'Table is not writable from the client',
      });
    }
    if (synced.kind !== 'rows') {
      throw new StateError(`${entry.table} is a unit member; it uploads through its unit`);
    }
    await sendRow(entry, synced);
  };

  const readUnit = async (
    database: ReadTransactionRunner,
    unit: SyncUnit,
    key: string,
    table: string,
  ): Promise<UnitCall | null> => {
    try {
      return await database.readTransaction((context) => unit.read(context, key));
    } catch (error: unknown) {
      reportError(log, 'Reading a queued unit', error);
      throw new UploadRejectedError({
        table,
        rowId: key,
        operation: 'read',
        message: String(error),
      });
    }
  };

  const uploadUnit = async (
    database: ReadTransactionRunner,
    unit: SyncUnit,
    key: string,
    table: string,
  ) => {
    const call = await readUnit(database, unit, key, table);
    if (call === null) {
      log.debug(`${unit.name} ${key} is gone locally; nothing to upload`);
      return;
    }
    const { error } = await client.rpc(call.fn, call.args);
    if (error !== null) {
      raise(error, call.fn, key, 'rpc');
    }
  };

  return {
    applyTransaction: async (database, crud) => {
      const units = new Map<string, Readonly<{ unit: SyncUnit; key: string; table: string }>>();
      for (const entry of crud) {
        const synced = byName.get(entry.table);
        if (synced?.kind !== 'unitMember') {
          await applyRow(entry);
          continue;
        }
        const key = synced.unit.keyOf(entry);
        if (key === null) {
          log.error(
            `Skipped a queued ${synced.unit.name} change that names no unit (${entry.table}/${entry.id})`,
          );
          continue;
        }
        const id = `${synced.unit.name}/${key}`;
        if (!units.has(id)) {
          units.set(id, { unit: synced.unit, key, table: entry.table });
        }
      }
      for (const { unit, key, table } of units.values()) {
        await uploadUnit(database, unit, key, table);
      }
    },
  };
}
