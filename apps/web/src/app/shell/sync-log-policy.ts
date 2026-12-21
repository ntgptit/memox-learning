import type { SyncPhase, SyncSnapshot } from '@/infrastructure/powersync/sync-snapshot'

export const SUCCESS_REPORT_INTERVAL_MS = 5 * 60_000

const TROUBLE: ReadonlySet<SyncPhase> = new Set(['offline', 'error', 'connecting'])

export interface SyncLogMemory {
  lastSuccessAt: number | null
  troubleSinceSuccess: boolean
  lastFailureKey: string | null
}

export const INITIAL_SYNC_LOG_MEMORY: SyncLogMemory = { lastSuccessAt: null, troubleSinceSuccess: false, lastFailureKey: null }

export type SyncLogDecision =
  | { kind: 'none' }
  | { kind: 'success' }
  | { kind: 'failure'; message: 'sync connection failed' | 'sync failed while connected'; detail: string }

export function decideSyncLog(
  memory: SyncLogMemory,
  snapshot: Pick<SyncSnapshot, 'phase' | 'connectionError' | 'errorDetail'>,
  context: { now: number; uploaded: boolean; pageWasHidden: boolean },
): { decision: SyncLogDecision; memory: SyncLogMemory } {
  const trouble = memory.troubleSinceSuccess || context.pageWasHidden || TROUBLE.has(snapshot.phase)
  if (snapshot.phase === 'synced') {
    const due = memory.lastSuccessAt === null || trouble || (context.uploaded && context.now - memory.lastSuccessAt >= SUCCESS_REPORT_INTERVAL_MS)
    if (!due) return { decision: { kind: 'none' }, memory: { ...memory, lastFailureKey: null } }
    return { decision: { kind: 'success' }, memory: { lastSuccessAt: context.now, troubleSinceSuccess: false, lastFailureKey: null } }
  }
  const failure = failureOf(snapshot)
  const next = { ...memory, troubleSinceSuccess: trouble }
  if (failure === null || failure.key === memory.lastFailureKey) return { decision: { kind: 'none' }, memory: next }
  return { decision: { kind: 'failure', message: failure.message, detail: failure.detail }, memory: { ...next, lastFailureKey: failure.key } }
}

function failureOf(snapshot: Pick<SyncSnapshot, 'phase' | 'connectionError' | 'errorDetail'>) {
  const detail = snapshot.errorDetail ?? snapshot.connectionError
  if (detail === null) return null
  if (snapshot.phase === 'offline' && snapshot.connectionError !== null) return { key: `connection:${detail}`, message: 'sync connection failed' as const, detail }
  if (snapshot.phase === 'error') return { key: `connected:${detail}`, message: 'sync failed while connected' as const, detail }
  return null
}
