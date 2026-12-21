import { describe, expect, it } from 'vitest';

import { firstValueOf } from '@/shared/lib/async-iterables';
import {
  localOnlySyncSnapshot,
  syncSnapshotFrom,
  syncSnapshotsEqual,
  watchSyncSnapshot,
  type SyncSnapshotDatabase,
  type SyncStatusView,
} from '@/infrastructure/powersync/sync-snapshot';
import { UploadRejectedError } from '@/infrastructure/powersync/upload-rejection';
import {
  clearUploadRejection,
  publishUploadRejection,
} from '@/infrastructure/powersync/upload-rejections';

const idle: SyncStatusView = {
  connected: false,
  connecting: false,
  downloading: false,
  uploading: false,
  downloadError: undefined,
  uploadError: undefined,
  hasSynced: undefined,
  lastSyncedAt: undefined,
};
const syncedAt = new Date(Date.UTC(2026, 9, 31, 9));
const connected: SyncStatusView = {
  ...idle,
  connected: true,
  hasSynced: true,
  lastSyncedAt: syncedAt,
};

const phase = (status: SyncStatusView, pending = 0) =>
  syncSnapshotFrom(status, pending, null).phase;

function rejection(transactionId: number | null) {
  return new UploadRejectedError({
    table: 'tasks',
    rowId: '1',
    operation: 'PATCH',
    code: '23514',
    transactionId,
  });
}

describe('syncSnapshotFrom', () => {
  it('not connected and not connecting is offline', () => {
    expect(phase(idle)).toBe('offline');
    expect(phase({ ...idle, downloadError: new Error('no network') })).toBe('offline');
  });

  it('connecting is reported as connecting', () => {
    expect(phase({ ...idle, connecting: true })).toBe('connecting');
  });

  it('connected but never synced is still syncing', () => {
    expect(phase({ ...idle, connected: true })).toBe('syncing');
  });

  it('synced requires a completed download and an empty upload queue', () => {
    expect(phase(connected)).toBe('synced');
    expect(phase(connected, 1)).toBe('syncing');
    expect(phase({ ...connected, uploading: true }, 2)).toBe('syncing');
    expect(phase({ ...connected, downloading: true })).toBe('syncing');
  });

  it('does not blink "syncing" while only device logs go up (nothing of the learner is queued)', () => {
    expect(phase({ ...connected, uploading: true }, 0)).toBe('synced');
  });

  it('an error while connected is reported as an error', () => {
    expect(phase({ ...connected, uploadError: new Error('503') })).toBe('error');
    expect(phase({ ...connected, downloadError: new Error('500') })).toBe('error');
  });

  it('a server rejection is an error that needs the user, even when offline', () => {
    const snapshot = syncSnapshotFrom({ ...idle, uploadError: rejection(7) }, 1, rejection(7));

    expect(snapshot).toEqual({
      phase: 'error',
      pendingChanges: 1,
      lastSyncedAt: null,
      rejectedTransactionId: 7,
      hasRejectedChange: true,
      connectionError: null,
      errorDetail: expect.stringContaining('23514') as string,
    });
  });

  it('reports why the connection failed while offline, and nothing otherwise', () => {
    const refused = { ...idle, downloadError: new Error('JWT verification failed') };

    expect(syncSnapshotFrom(refused, 0, null)).toMatchObject({
      phase: 'offline',
      connectionError: 'JWT verification failed',
    });
    expect(syncSnapshotFrom(idle, 0, null).connectionError).toBeNull();
    expect(syncSnapshotFrom({ ...refused, connecting: true }, 0, null).connectionError).toBeNull();
    expect(
      syncSnapshotFrom({ ...connected, downloadError: new Error('500') }, 0, null).connectionError,
    ).toBeNull();
  });

  it('reads the message of an error that crossed the worker boundary as a plain object', () => {
    const relayed = { __powersyncError: true, name: 'TypeError', message: 'network error', state: 'serialized' };

    expect(syncSnapshotFrom({ ...idle, downloadError: relayed as unknown as Error }, 0, null).connectionError).toBe('network error');
  });

  it('describes the exception PowerSync reported, in any phase, for the device log', () => {
    const refused = Object.assign(new Error('HTTP Unauthorized'), { status: 401 });
    refused.stack = 'Error: HTTP Unauthorized\n    at postStream (remote.js:1:1)';
    const detail = 'Error: HTTP Unauthorized [status=401]\n  at postStream (remote.js:1:1)';

    expect(syncSnapshotFrom({ ...idle, downloadError: refused }, 0, null).errorDetail).toBe(detail);
    expect(syncSnapshotFrom({ ...connected, uploadError: refused }, 1, null).errorDetail).toBe(detail);
    expect(syncSnapshotFrom(connected, 0, null).errorDetail).toBeNull();
  });

  it('a new exception with the same phase is a new snapshot', () => {
    const failed = (message: string) =>
      syncSnapshotFrom({ ...idle, downloadError: Object.assign(new TypeError(message), { stack: undefined }) }, 0, null);

    expect(syncSnapshotsEqual(failed('Failed to fetch'), failed('Failed to fetch'))).toBe(true);
    expect(syncSnapshotsEqual(failed('Failed to fetch'), failed('Load failed'))).toBe(false);
  });

  it('a rejection outlived by an empty queue offers nothing to discard', () => {
    const snapshot = syncSnapshotFrom({ ...connected, uploadError: rejection(7) }, 0, rejection(7));

    expect(snapshot.hasRejectedChange).toBe(false);
    expect(snapshot.rejectedTransactionId).toBeNull();
  });

  it('a rejection without its transaction offers nothing to discard', () => {
    const snapshot = syncSnapshotFrom({ ...idle }, 1, rejection(null));

    expect(snapshot.hasRejectedChange).toBe(false);
    expect(snapshot.phase).toBe('offline');
  });

  it('reads the rejection the connector published, not the status error the worker serialised', () => {
    const relayed = { name: 'UploadRejectedError', message: 'Upload rejected' } as Error;

    expect(syncSnapshotFrom({ ...connected, uploadError: relayed }, 1, rejection(7))).toMatchObject(
      { phase: 'error', rejectedTransactionId: 7, hasRejectedChange: true },
    );
    expect(syncSnapshotFrom({ ...idle, uploadError: relayed }, 1, rejection(7)).phase).toBe(
      'error',
    );
    expect(syncSnapshotFrom({ ...connected, uploadError: relayed }, 1, null)).toMatchObject({
      phase: 'error',
      hasRejectedChange: false,
    });
    expect(syncSnapshotFrom({ ...idle, uploadError: rejection(7) }, 1, null).phase).toBe('offline');
  });

  it('going offline mid-upload shows offline with the pending count kept', () => {
    const snapshot = syncSnapshotFrom({ ...idle, lastSyncedAt: syncedAt }, 3, null);

    expect(snapshot.phase).toBe('offline');
    expect(snapshot.pendingChanges).toBe(3);
  });

  it('carries the last sync time and is value-equal', () => {
    const first = syncSnapshotFrom(connected, 0, null);
    const second = syncSnapshotFrom(
      { ...connected, lastSyncedAt: new Date(syncedAt.getTime()) },
      0,
      null,
    );

    expect(first.lastSyncedAt).toBe(syncedAt);
    expect(syncSnapshotsEqual(first, second)).toBe(true);
  });

  it('tells snapshots apart by each field', () => {
    const base = syncSnapshotFrom(connected, 0, null);
    const later = syncSnapshotFrom(
      { ...connected, lastSyncedAt: new Date(syncedAt.getTime() + 1) },
      0,
      null,
    );

    expect(syncSnapshotsEqual(base, later)).toBe(false);
    expect(
      syncSnapshotsEqual(
        base,
        syncSnapshotFrom({ ...connected, lastSyncedAt: undefined }, 0, null),
      ),
    ).toBe(false);
    expect(syncSnapshotsEqual(base, syncSnapshotFrom(connected, 1, null))).toBe(false);
    expect(syncSnapshotsEqual(base, syncSnapshotFrom(idle, 0, null))).toBe(false);
    expect(
      syncSnapshotsEqual(
        syncSnapshotFrom(connected, 1, rejection(4)),
        syncSnapshotFrom(connected, 1, rejection(5)),
      ),
    ).toBe(false);
  });

  it('local-only has nothing pending', () => {
    expect(localOnlySyncSnapshot).toEqual({
      phase: 'localOnly',
      pendingChanges: 0,
      lastSyncedAt: null,
      rejectedTransactionId: null,
      hasRejectedChange: false,
      connectionError: null,
      errorDetail: null,
    });
  });
});

function fakeDatabase(initial: SyncStatusView, pending: number) {
  let status = initial;
  let count = pending;
  const statusListeners = new Set<(status: SyncStatusView) => void>();
  const watchListeners = new Set<() => void>();
  const database: SyncSnapshotDatabase = {
    get currentStatus() {
      return status;
    },
    registerListener(listener) {
      const handler = listener.statusChanged;
      if (handler === undefined) {
        return () => undefined;
      }
      statusListeners.add(handler);
      return () => {
        statusListeners.delete(handler);
      };
    },
    watch: (_sql, _parameters, options) =>
      (async function* () {
        const signal = options?.signal;
        let dirty = true;
        let wake: (() => void) | undefined;
        const listener = () => {
          dirty = true;
          wake?.();
        };
        watchListeners.add(listener);
        signal?.addEventListener('abort', listener, { once: true });
        try {
          for (;;) {
            if (!dirty) {
              await new Promise<void>((resolve) => {
                wake = resolve;
              });
            }
            dirty = false;
            if (signal?.aborted === true) {
              return;
            }
            yield { rows: { _array: [{ pending: count }] } };
          }
        } finally {
          watchListeners.delete(listener);
        }
      })(),
  };
  return {
    database,
    emit(next: SyncStatusView) {
      status = next;
      for (const listener of [...statusListeners]) {
        listener(next);
      }
    },
    setPending(next: number) {
      count = next;
      for (const listener of [...watchListeners]) {
        listener();
      }
    },
    listeners: () => statusListeners.size + watchListeners.size,
  };
}

async function next<T>(iterator: AsyncIterator<T>): Promise<T> {
  const result = await iterator.next();
  if (result.done === true) {
    throw new Error('the watch ended');
  }
  return result.value;
}

describe('watchSyncSnapshot', () => {
  it('starts from the current status and the queue size', async () => {
    const fake = fakeDatabase(connected, 2);

    const snapshot = await firstValueOf(watchSyncSnapshot(fake.database));

    expect(snapshot.phase).toBe('syncing');
    expect(snapshot.pendingChanges).toBe(2);
  });

  it('pending uploads show their count and clear when the queue empties', async () => {
    const fake = fakeDatabase(connected, 0);
    const controller = new AbortController();
    const iterator = watchSyncSnapshot(fake.database, { signal: controller.signal })[
      Symbol.asyncIterator
    ]();

    expect(await next(iterator)).toMatchObject({ phase: 'synced', pendingChanges: 0 });
    fake.setPending(2);
    expect(await next(iterator)).toMatchObject({ phase: 'syncing', pendingChanges: 2 });
    fake.setPending(0);
    expect(await next(iterator)).toMatchObject({ phase: 'synced', pendingChanges: 0 });
    controller.abort();
  });

  it('follows status changes', async () => {
    const fake = fakeDatabase(connected, 1);
    const controller = new AbortController();
    const iterator = watchSyncSnapshot(fake.database, { signal: controller.signal })[
      Symbol.asyncIterator
    ]();

    expect(await next(iterator)).toMatchObject({ phase: 'syncing', pendingChanges: 1 });
    fake.emit({ ...idle, lastSyncedAt: syncedAt });
    expect(await next(iterator)).toMatchObject({ phase: 'offline', pendingChanges: 1 });
    controller.abort();
  });

  it('a rejected upload shows once published and stays until the queue no longer holds it', async () => {
    const relayed = { name: 'UploadRejectedError', message: 'Upload rejected' } as Error;
    const fake = fakeDatabase({ ...connected, uploadError: relayed }, 1);
    const controller = new AbortController();
    const iterator = watchSyncSnapshot(fake.database, { signal: controller.signal })[
      Symbol.asyncIterator
    ]();

    expect(await next(iterator)).toMatchObject({ phase: 'error', hasRejectedChange: false });
    publishUploadRejection(fake.database, rejection(4));
    expect(await next(iterator)).toMatchObject({
      phase: 'error',
      hasRejectedChange: true,
      rejectedTransactionId: 4,
    });
    fake.setPending(0);
    expect(await next(iterator)).toMatchObject({ phase: 'error', hasRejectedChange: false });
    controller.abort();
  });

  it('a cleared rejection leaves the discard action', async () => {
    const fake = fakeDatabase(idle, 2);
    publishUploadRejection(fake.database, rejection(4));
    const controller = new AbortController();
    const iterator = watchSyncSnapshot(fake.database, { signal: controller.signal })[
      Symbol.asyncIterator
    ]();

    expect(await next(iterator)).toMatchObject({ phase: 'error', hasRejectedChange: true });
    clearUploadRejection(fake.database);
    expect(await next(iterator)).toMatchObject({ phase: 'offline', pendingChanges: 2 });
    controller.abort();
  });

  it('stops listening to the database when aborted', async () => {
    const fake = fakeDatabase(connected, 0);
    const controller = new AbortController();
    const iterator = watchSyncSnapshot(fake.database, { signal: controller.signal })[
      Symbol.asyncIterator
    ]();
    await next(iterator);
    expect(fake.listeners()).toBe(2);

    const pending = iterator.next();
    controller.abort();

    expect((await pending).done).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fake.listeners()).toBe(0);
  });
});
