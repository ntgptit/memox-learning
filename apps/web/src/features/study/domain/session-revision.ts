import type { SnapshotWriteOutcome } from '@/shared/lib/snapshot-write-outcome'

export type StudySessionStatus = 'active' | 'paused' | 'completed'

export interface StoredSnapshotVersion {
  revision: number
  status: StudySessionStatus
}

export const FIRST_REVISION = 1

export function nextLocalRevision(currentRevision: number): number {
  if (!Number.isInteger(currentRevision) || currentRevision < 0) {
    throw new RangeError(`Invalid study session revision: ${currentRevision}`)
  }
  return currentRevision + 1
}

export function decideSnapshotWrite(stored: StoredSnapshotVersion | null, incomingRevision: number): SnapshotWriteOutcome {
  if (stored === null) {
    return 'applied'
  }
  if (stored.status === 'completed') {
    return 'completed'
  }
  return incomingRevision > stored.revision ? 'applied' : 'stale'
}
