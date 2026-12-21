import { parseTimestampMs } from './ebook-progress'

export interface ResumeCandidate {
  chapterId: string | null
  readAt: string | null
  updatedAt?: string | null
  source: 'book' | 'chapter'
}

export interface ResumeEvent {
  chapterId: string
  readAt: string | null
}

export function readableChapterIdsOf(
  chapters: readonly { id: string; publishedRevisionId: string | null }[],
): Set<string> {
  return new Set(chapters.filter((chapter) => chapter.publishedRevisionId !== null).map((chapter) => chapter.id))
}

export function pickResumeEvent(
  candidates: readonly ResumeCandidate[],
  readableChapterIds: ReadonlySet<string>,
): ResumeEvent | null {
  let best: { event: ResumeEvent; ms: number; rank: number } | null = null
  for (const candidate of candidates) {
    if (candidate.chapterId === null || !readableChapterIds.has(candidate.chapterId)) continue
    const readAt = candidate.readAt ?? candidate.updatedAt ?? null
    const ms = parseTimestampMs(readAt)
    const rank = candidate.source === 'book' ? 2 : 1
    if (best === null || ms > best.ms || (ms === best.ms && rank > best.rank)) {
      best = { event: { chapterId: candidate.chapterId, readAt }, ms, rank }
    }
  }
  return best?.event ?? null
}

export interface DetailResumeTarget {
  chapterId: string | null
  isResuming: boolean
}

export function resolveDetailResume(
  detail: { ebook: { lastChapterId: string | null }; chapters: readonly { id: string }[] } | null,
): DetailResumeTarget {
  if (detail === null || detail.chapters.length === 0) return { chapterId: null, isResuming: false }
  const savedId = detail.ebook.lastChapterId
  if (savedId !== null && detail.chapters.some((chapter) => chapter.id === savedId)) {
    return { chapterId: savedId, isResuming: true }
  }
  return { chapterId: detail.chapters[0]?.id ?? null, isResuming: false }
}
