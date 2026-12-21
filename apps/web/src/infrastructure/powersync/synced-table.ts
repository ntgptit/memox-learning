import { Schema, type CrudEntry, type DBGetUtils, type Table } from '@powersync/web';

export type RowSyncedTable = Readonly<{
  kind: 'rows';
  name: string;
  table: Table;
  uploadColumns: ReadonlySet<string>;
  immutableColumns: ReadonlySet<string>;
}>;

export type UnitMemberSyncedTable = Readonly<{
  kind: 'unitMember';
  name: string;
  table: Table;
  unit: SyncUnit;
}>;

export type SyncedTable = RowSyncedTable | UnitMemberSyncedTable;

export type UnitCall = Readonly<{ fn: string; args: Readonly<Record<string, unknown>> }>;

export type SyncUnit = Readonly<{
  name: string;
  keyOf: (entry: CrudEntry) => string | null;
  read: (context: DBGetUtils, key: string) => Promise<UnitCall | null>;
}>;

export function rowSyncedTable(
  name: string,
  table: Table,
  columns: Readonly<{ upload: readonly string[]; immutable: readonly string[] }>,
): RowSyncedTable {
  return {
    kind: 'rows',
    name,
    table,
    uploadColumns: new Set(columns.upload),
    immutableColumns: new Set(columns.immutable),
  };
}

export function unitMemberSyncedTable(
  name: string,
  table: Table,
  unit: SyncUnit,
): UnitMemberSyncedTable {
  return { kind: 'unitMember', name, table, unit };
}

export function schemaOf(tables: readonly SyncedTable[]): Schema {
  return new Schema(Object.fromEntries(tables.map((synced) => [synced.name, synced.table])));
}
