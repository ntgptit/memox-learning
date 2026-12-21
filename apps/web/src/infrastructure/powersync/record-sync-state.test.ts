import { describe, expect, it } from 'vitest';

import { recordSyncStateOf } from '@/infrastructure/powersync/record-sync-state';

describe('recordSyncStateOf', () => {
  it('a local write is never synced: only an empty upload queue is', () => {
    expect(recordSyncStateOf({ isLocalOnly: true, hasPendingChanges: true })).toBe('savedLocally');
    expect(recordSyncStateOf({ isLocalOnly: true, hasPendingChanges: false })).toBe('savedLocally');
    expect(recordSyncStateOf({ isLocalOnly: false, hasPendingChanges: true })).toBe('pending');
    expect(recordSyncStateOf({ isLocalOnly: false, hasPendingChanges: false })).toBe('synced');
  });
});
