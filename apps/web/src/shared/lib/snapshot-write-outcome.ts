export type SnapshotWriteOutcome = 'applied' | 'stale' | 'completed'

export function isSnapshotWriteOutcome(value: unknown): value is SnapshotWriteOutcome {
  return value === 'applied' || value === 'stale' || value === 'completed'
}
