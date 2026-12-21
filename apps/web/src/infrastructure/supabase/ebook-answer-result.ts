export type EbookAnswerEventStatus = 'accepted' | 'conflict' | 'duplicate'

export interface EbookAnswerEventResult {
  id: string
  status: EbookAnswerEventStatus
}

const STATUSES: readonly unknown[] = ['accepted', 'conflict', 'duplicate']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseEbookAnswerEventResult(data: unknown): EbookAnswerEventResult {
  if (isRecord(data)) {
    const { id, status } = data
    if (typeof id === 'string' && id.length > 0 && STATUSES.includes(status)) {
      return { id, status: status as EbookAnswerEventStatus }
    }
  }
  throw new Error(`Unexpected fc_ebooks_record_answer_event result: ${JSON.stringify(data) ?? String(data)}`)
}
