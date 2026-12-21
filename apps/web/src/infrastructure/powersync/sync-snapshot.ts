import type { SyncStatus } from '@powersync/web';

import { describeErrorDetail } from '@/shared/logging/describe-error';
import { markStartup } from '@/shared/logging/startup-marks';
import { combineLatest } from '@/shared/lib/async-streams';
import { ObservedValue } from '@/shared/lib/observed-value';

import { watchAll, type WatchableDatabase, type WatchOptions } from './sql-statement';
import { countPendingUploads } from './upload-queue';
import type { UploadRejectedError } from './upload-rejection';
import { uploadRejectionOf } from './upload-rejections';

export type SyncPhase = 'localOnly' | 'offline' | 'connecting' | 'syncing' | 'synced' | 'error';

export type SyncSnapshot = Readonly<{
  phase: SyncPhase;
  pendingChanges: number;
  lastSyncedAt: Date | null;
  rejectedTransactionId: number | null;
  hasRejectedChange: boolean;
  connectionError: string | null;
  errorDetail: string | null;
}>;

export type SyncStatusView = Pick<
  SyncStatus,
  | 'connected'
  | 'connecting'
  | 'downloading'
  | 'uploading'
  | 'downloadError'
  | 'uploadError'
  | 'hasSynced'
  | 'lastSyncedAt'
>;

export const localOnlySyncSnapshot: SyncSnapshot = {
  phase: 'localOnly',
  pendingChanges: 0,
  lastSyncedAt: null,
  rejectedTransactionId: null,
  hasRejectedChange: false,
  connectionError: null,
  errorDetail: null,
};

export function syncSnapshotFrom(
  status: SyncStatusView,
  pendingChanges: number,
  rejection: UploadRejectedError | null,
): SyncSnapshot {
  const rejectedTransactionId =
    rejection !== null && pendingChanges > 0 ? rejection.transactionId : null;
  const rejected = rejectedTransactionId !== null;
  return {
    phase: phaseOf(status, pendingChanges, rejected),
    pendingChanges,
    lastSyncedAt: status.lastSyncedAt ?? null,
    rejectedTransactionId,
    hasRejectedChange: rejected,
    connectionError: connectionErrorOf(status),
    errorDetail: errorDetailOf(status),
  };
}

function errorDetailOf(status: SyncStatusView): string | null {
  const error: unknown = status.downloadError ?? status.uploadError;
  return error === undefined || error === null ? null : describeErrorDetail(error);
}

function connectionErrorOf(status: SyncStatusView): string | null {
  if (status.connected || status.connecting) {
    return null;
  }
  const error: unknown = status.downloadError;
  if (error === undefined || error === null) {
    return null;
  }
  return messageOf(error);
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  const message = typeof error === 'object' && error !== null ? (error as { message?: unknown }).message : undefined;
  return typeof message === 'string' ? message : String(error);
}

function phaseOf(status: SyncStatusView, pendingChanges: number, rejected: boolean): SyncPhase {
  if (rejected) {
    return 'error';
  }
  if (status.connected) {
    return connectedPhase(status, pendingChanges);
  }
  if (status.connecting) {
    return 'connecting';
  }
  return 'offline';
}

function connectedPhase(status: SyncStatusView, pendingChanges: number): SyncPhase {
  if ((status.downloadError ?? status.uploadError) !== undefined) {
    return 'error';
  }
  const busy = status.downloading || pendingChanges > 0 || status.hasSynced !== true;
  return busy ? 'syncing' : 'synced';
}

export function syncSnapshotsEqual(a: SyncSnapshot, b: SyncSnapshot): boolean {
  return (
    a.phase === b.phase &&
    a.pendingChanges === b.pendingChanges &&
    a.lastSyncedAt?.getTime() === b.lastSyncedAt?.getTime() &&
    a.rejectedTransactionId === b.rejectedTransactionId &&
    a.connectionError === b.connectionError &&
    a.errorDetail === b.errorDetail
  );
}

export type SyncSnapshotDatabase = WatchableDatabase &
  Readonly<{
    currentStatus: SyncStatusView;
    registerListener(
      listener: Partial<{ statusChanged: (status: SyncStatusView) => void }>,
    ): () => void;
  }>;

export async function* watchSyncSnapshot(
  database: SyncSnapshotDatabase,
  options: WatchOptions = {},
): AsyncGenerator<SyncSnapshot, void, undefined> {
  let previous: SyncSnapshot | undefined;
  for await (const [[status, pending], rejection] of combineLatest(
    (signal) =>
      combineLatest(
        (inner) => statuses(database, inner),
        (inner) => pendingCounts(database, inner),
        signal,
      ),
    (signal) => uploadRejectionOf(database).watch(signal),
    options.signal,
  )) {
    const snapshot = syncSnapshotFrom(status, pending, rejection);
    if (previous !== undefined && syncSnapshotsEqual(previous, snapshot)) {
      continue;
    }
    previous = snapshot;
    yield snapshot;
  }
}

async function* statuses(
  database: SyncSnapshotDatabase,
  signal: AbortSignal,
): AsyncGenerator<SyncStatusView, void, undefined> {
  const status = new ObservedValue<SyncStatusView>(database.currentStatus);
  const unregister = database.registerListener({
    statusChanged: (next) => {
      if (next.connected) markStartup('sync-connected');
      status.set(next);
    },
  });
  try {
    yield* status.watch(signal);
  } finally {
    unregister();
  }
}

async function* pendingCounts(
  database: SyncSnapshotDatabase,
  signal: AbortSignal,
): AsyncGenerator<number, void, undefined> {
  for await (const rows of watchAll(database, countPendingUploads, [], { signal })) {
    yield rows[0]?.pending ?? 0;
  }
}
