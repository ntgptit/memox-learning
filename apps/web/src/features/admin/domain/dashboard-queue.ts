export type QueueTone = 'danger' | 'warn' | 'neutral'

export type QueueArea = 'operations' | 'content' | 'people'

export type QueueItemId = 'supportWaiting' | 'deviceErrors' | 'deviceWarnings' | 'examsDraft' | 'accountsDeactivated'

export type TriageItemId = QueueItemId | 'commentsReported' | 'examReportsOpen' | 'questionsInReview' | 'ebooksDraft' | 'mediaDraft'

export interface QueueItem<Id extends TriageItemId = QueueItemId> {
  id: Id
  count: number
  tone: QueueTone
  area: QueueArea
  warnings: number
}

export interface QueueInput {
  supportWaiting: number
  deviceErrors24h: number
  deviceWarnings24h: number
  examsDraft: number
  accountsDeactivated: number
}

export interface TriageInput extends QueueInput {
  questionsInReview: number
  commentsReported: number
  examReportsOpen: number
  ebooksDraft: number
  mediaDraft: number
}

const LEGACY_IDS: ReadonlySet<TriageItemId> = new Set<QueueItemId>(['supportWaiting', 'deviceErrors', 'deviceWarnings', 'examsDraft', 'accountsDeactivated'])

const ORDER: readonly { id: Exclude<TriageItemId, 'deviceErrors' | 'deviceWarnings'>; key: keyof TriageInput; tone: QueueTone; area: QueueArea }[] = [
  { id: 'supportWaiting', key: 'supportWaiting', tone: 'warn', area: 'people' },
  { id: 'commentsReported', key: 'commentsReported', tone: 'warn', area: 'operations' },
  { id: 'examReportsOpen', key: 'examReportsOpen', tone: 'warn', area: 'operations' },
  { id: 'questionsInReview', key: 'questionsInReview', tone: 'warn', area: 'content' },
  { id: 'examsDraft', key: 'examsDraft', tone: 'warn', area: 'content' },
  { id: 'ebooksDraft', key: 'ebooksDraft', tone: 'neutral', area: 'content' },
  { id: 'mediaDraft', key: 'mediaDraft', tone: 'neutral', area: 'content' },
  { id: 'accountsDeactivated', key: 'accountsDeactivated', tone: 'neutral', area: 'people' },
]

function deviceItem(input: QueueInput): QueueItem<TriageItemId> | null {
  if (input.deviceErrors24h > 0) return { id: 'deviceErrors', count: input.deviceErrors24h, tone: 'danger', area: 'operations', warnings: input.deviceWarnings24h }
  if (input.deviceWarnings24h > 0) return { id: 'deviceWarnings', count: input.deviceWarnings24h, tone: 'warn', area: 'operations', warnings: 0 }
  return null
}

export function dashboardTriage(input: TriageInput): QueueItem<TriageItemId>[] {
  const device = deviceItem(input)
  const rest = ORDER.flatMap(({ id, key, tone, area }) => {
    const count = input[key]
    return count > 0 ? [{ id, count, tone, area, warnings: 0 }] : []
  })
  return device === null ? rest : [device, ...rest]
}

function isLegacy(item: QueueItem<TriageItemId>): item is QueueItem<QueueItemId> {
  return LEGACY_IDS.has(item.id)
}

export function dashboardQueue(input: QueueInput): QueueItem[] {
  const triage = dashboardTriage({ ...input, questionsInReview: 0, commentsReported: 0, examReportsOpen: 0, ebooksDraft: 0, mediaDraft: 0 })
  return triage.filter(isLegacy)
}

export function triageTotal(items: readonly QueueItem<TriageItemId>[]): number {
  return items.reduce((total, item) => total + item.count, 0)
}
