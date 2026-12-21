export type RecordSyncState = 'savedLocally' | 'pending' | 'synced';

export function recordSyncStateOf(
  record: Readonly<{ isLocalOnly: boolean; hasPendingChanges: boolean }>,
): RecordSyncState {
  if (record.isLocalOnly) {
    return 'savedLocally';
  }
  return record.hasPendingChanges ? 'pending' : 'synced';
}
