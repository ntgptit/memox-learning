import { REPORT_REASONS, type ReportReason } from './story-comments'

export type ModerationAction = 'keep' | 'hide' | 'delete'

export interface ReportedComment {
  id: string
  body: string
  status: 'visible' | 'auto_hidden'
  paragraphId: string | null
  createdAt: string
  storyId: string
  storyTitle: string
  chapterId: string | null
  chapterPosition: number | null
  chapterTitle: string | null
  authorId: string | null
  authorName: string | null
  authorBannedUntil: string | 'forever' | null
  reportCount: number
  reasons: Partial<Record<ReportReason, number>>
  notes: string[]
  lastReportedAt: string
}

export function writerName(item: Pick<ReportedComment, 'authorId' | 'authorName'>, words: { deleted: string; unnamed: string }): string {
  if (item.authorId === null) return words.deleted
  return item.authorName ?? words.unnamed
}

export const BAN_DURATIONS = ['1d', '7d', '30d', 'forever'] as const
export type BanDuration = (typeof BAN_DURATIONS)[number]

const BAN_DAYS: Record<Exclude<BanDuration, 'forever'>, number> = { '1d': 1, '7d': 7, '30d': 30 }

export const MODERATION_REASON_MAX_LENGTH = 500

export function isModerationReasonValid(reason: string): boolean {
  const trimmed = reason.trim()
  return trimmed.length >= 1 && trimmed.length <= MODERATION_REASON_MAX_LENGTH
}

export function banUntil(duration: BanDuration, now: Date): string {
  if (duration === 'forever') return 'infinity'
  return new Date(now.getTime() + BAN_DAYS[duration] * 24 * 60 * 60 * 1000).toISOString()
}

export function withoutComment(queue: readonly ReportedComment[], id: string): ReportedComment[] {
  return queue.filter((item) => item.id !== id)
}

export function withAuthorBan(queue: readonly ReportedComment[], authorId: string, until: string | 'forever' | null): ReportedComment[] {
  return queue.map((item) => (item.authorId === authorId ? { ...item, authorBannedUntil: until } : item))
}

export function reasonsByCount(reasons: ReportedComment['reasons']): { reason: ReportReason; count: number }[] {
  const listed: { reason: ReportReason; count: number }[] = []
  for (const reason of REPORT_REASONS) {
    const count = reasons[reason] ?? 0
    if (count > 0) listed.push({ reason, count })
  }
  return listed.sort((a, b) => b.count - a.count)
}
