import { sumBookExerciseStats } from './ebook-exercise-progress'
import type {
  EbookBookProgress,
  EbookChapterBundle,
  EbookChapterProgress,
  EbookChapterState,
  EbookDetailData,
  EbookSummary,
} from './ebook-models'
import {
  answerEventMs,
  answerEventStamp,
  compareAnswerEvents,
  computeBookCompletionPct,
  parseTimestampMs,
  type StoredEbookAnswerRow,
} from './ebook-progress'
import { pickResumeEvent, readableChapterIdsOf, type ResumeCandidate, type ResumeEvent } from './ebook-resume'

export { answerEventMs, parseTimestampMs }

function pickNewerTimestamp(a: string | null, b: string | null): 'a' | 'b' {
  if (a === null) return 'b'
  if (b === null) return 'a'
  return parseTimestampMs(b) > parseTimestampMs(a) ? 'b' : 'a'
}

export interface ShelfMergeSources {
  onlineChapters: readonly EbookChapterState[]
  localChapters: readonly EbookChapterState[]
  localRevisionIds: ReadonlySet<string>
  onlineIsFresh?: boolean
}

export interface DetailMergeOptions {
  onlineIsFresh?: boolean
}

function shownChapters<T extends { id: string }>(
  onlineChapters: readonly T[],
  localChapters: readonly { id: string }[],
  narrowToLocal: boolean,
): readonly T[] {
  if (!narrowToLocal) return onlineChapters
  const localIds = new Set(localChapters.map((chapter) => chapter.id))
  return onlineChapters.filter((chapter) => localIds.has(chapter.id))
}

export function resolveDownloadedOnDevice(
  currentChapters: readonly { publishedRevisionId: string | null }[],
  localRevisionIds: ReadonlySet<string>,
  localCoverageComplete: boolean,
): boolean {
  const revisionIds = currentChapters.flatMap((chapter) =>
    typeof chapter.publishedRevisionId === 'string' ? [chapter.publishedRevisionId] : [],
  )
  if (revisionIds.length === 0) return localCoverageComplete
  return revisionIds.every((id) => localRevisionIds.has(id))
}

export function resumableChapterIds(
  currentChapters: readonly { id: string; publishedRevisionId: string | null }[],
  localChapters: readonly { id: string; publishedRevisionId: string | null }[],
  localKnown: boolean = localChapters.length > 0,
): Set<string> {
  const current = readableChapterIdsOf(currentChapters)
  if (!localKnown) return current
  const local = readableChapterIdsOf(localChapters)
  return new Set([...current].filter((id) => local.has(id)))
}

function groupChaptersByBook(chapters: readonly EbookChapterState[]): Map<string, EbookChapterState[]> {
  const groups = new Map<string, EbookChapterState[]>()
  for (const chapter of chapters) {
    const group = groups.get(chapter.ebookId)
    if (group === undefined) groups.set(chapter.ebookId, [chapter])
    else group.push(chapter)
  }
  return groups
}

function summaryResumeCandidate(book: Pick<EbookSummary, 'lastChapterId' | 'lastReadAt'>): ResumeCandidate {
  return { chapterId: book.lastChapterId, readAt: book.lastReadAt, source: 'book' }
}

function mergeShelfBook(
  online: EbookSummary,
  local: EbookSummary | undefined,
  onlineChapters: readonly EbookChapterState[],
  localChapters: readonly EbookChapterState[],
  localRevisionIds: ReadonlySet<string>,
  onlineIsFresh: boolean,
): EbookSummary {
  const narrowToLocal = !onlineIsFresh && local !== undefined
  const chapters = shownChapters(onlineChapters, localChapters, narrowToLocal)
  const localById = new Map(localChapters.map((chapter) => [chapter.id, chapter]))
  const mergedChapters = chapters.map((chapter) => {
    const localCh = localById.get(chapter.id)
    const exerciseTotal = (chapter.exerciseTotal ?? 0) > 0 ? (chapter.exerciseTotal ?? 0) : (localCh?.exerciseTotal ?? 0)
    const exerciseChecked =
      !onlineIsFresh && localCh !== undefined
        ? (localCh.exerciseChecked ?? 0)
        : (chapter.exerciseTotal ?? 0) > 0
          ? (chapter.exerciseChecked ?? 0)
          : (localCh?.exerciseChecked ?? 0)
    return {
      completionPct: Math.max(chapter.completionPct, localCh?.completionPct ?? 0),
      exerciseChecked,
      exerciseTotal,
    }
  })
  const completionPct = computeBookCompletionPct(mergedChapters)
  const bookExercises = sumBookExerciseStats(mergedChapters)
  const resume = pickResumeEvent(
    local === undefined ? [summaryResumeCandidate(online)] : [summaryResumeCandidate(online), summaryResumeCandidate(local)],
    resumableChapterIds(chapters, localChapters, narrowToLocal),
  )
  return {
    ...online,
    chapterCount: narrowToLocal ? chapters.length : online.chapterCount,
    inLibrary: local?.inLibrary ?? online.inLibrary,
    downloadedOnDevice: resolveDownloadedOnDevice(chapters, localRevisionIds, local?.downloadedOnDevice ?? false),
    lastChapterId: resume?.chapterId ?? null,
    lastReadAt: resume?.readAt ?? null,
    completionPct,
    exerciseChecked: bookExercises.exerciseChecked,
    exerciseTotal: bookExercises.exerciseTotal,
  }
}

export function mergeShelfBooks(
  onlineBooks: readonly EbookSummary[],
  localBooks: readonly EbookSummary[],
  sources: ShelfMergeSources,
): EbookSummary[] {
  const localById = new Map(localBooks.map((book) => [book.id, book]))
  const onlineChaptersByBook = groupChaptersByBook(sources.onlineChapters)
  const localChaptersByBook = groupChaptersByBook(sources.localChapters)
  return onlineBooks.map((online) =>
    mergeShelfBook(
      online,
      localById.get(online.id),
      onlineChaptersByBook.get(online.id) ?? [],
      localChaptersByBook.get(online.id) ?? [],
      sources.localRevisionIds,
      sources.onlineIsFresh ?? true,
    ),
  )
}

function keepResumable(progress: EbookBookProgress | null, resumable: ReadonlySet<string>): EbookBookProgress | null {
  if (progress === null || progress.chapterId === null || !resumable.has(progress.chapterId)) return null
  return progress
}

function mergeBookProgress(
  online: EbookBookProgress | null,
  local: EbookBookProgress | null,
): EbookBookProgress | null {
  if (local === null) return online
  if (online === null) return local
  return pickNewerTimestamp(online.readAt, local.readAt) === 'b' ? local : online
}

function alignBookProgress(
  progress: EbookBookProgress | null,
  ebookId: string,
  resume: ResumeEvent | null,
): EbookBookProgress | null {
  if (resume === null) return null
  if (progress !== null && progress.chapterId === resume.chapterId) return progress
  return { ebookId, chapterId: resume.chapterId, pageId: null, blockId: null, readAt: resume.readAt }
}

export function mergeChapterProgress(
  online: EbookChapterProgress | null,
  local: EbookChapterProgress | null,
): EbookChapterProgress | null {
  if (local === null) return online
  if (online === null) return local
  const latest = pickNewerTimestamp(online.readAt, local.readAt) === 'b' ? local : online
  return {
    ...latest,
    completionPct: Math.max(online.completionPct, local.completionPct),
  }
}

export function mergeEbookDetail(
  online: EbookDetailData,
  local: EbookDetailData | null,
  localInLibrary: boolean | null,
  localRevisionIds: ReadonlySet<string>,
  options: DetailMergeOptions = {},
): EbookDetailData {
  const narrowToLocal = options.onlineIsFresh === false && local !== null
  const localChaptersById = new Map((local?.chapters ?? []).map((chapter) => [chapter.id, chapter]))
  const mergedChapters = online.chapters.map((chapter) => {
    const localChapter = localChaptersById.get(chapter.id)
    if (localChapter === undefined) return chapter
    const useLocalRead = pickNewerTimestamp(chapter.lastReadAt, localChapter.lastReadAt) === 'b'
    const useLocalExercise =
      options.onlineIsFresh === false || ((chapter.exerciseTotal ?? 0) === 0 && (localChapter.exerciseTotal ?? 0) > 0)
    return {
      ...chapter,
      completionPct: Math.max(chapter.completionPct, localChapter.completionPct),
      exerciseChecked: useLocalExercise ? (localChapter.exerciseChecked ?? 0) : (chapter.exerciseChecked ?? 0),
      exerciseTotal: useLocalExercise ? (localChapter.exerciseTotal ?? 0) : (chapter.exerciseTotal ?? 0),
      lastReadAt: useLocalRead ? localChapter.lastReadAt : chapter.lastReadAt,
    }
  })
  const chapters = [...shownChapters(mergedChapters, local?.chapters ?? [], narrowToLocal)]
  const resumable = resumableChapterIds(chapters, local?.chapters ?? [], narrowToLocal)
  const latestProgress = mergeBookProgress(
    keepResumable(online.bookProgress, resumable),
    keepResumable(local?.bookProgress ?? null, resumable),
  )
  const resume = pickResumeEvent(
    [
      { chapterId: latestProgress?.chapterId ?? null, readAt: latestProgress?.readAt ?? null, source: 'book' as const },
      ...chapters
        .filter((chapter) => chapter.lastReadAt !== null || chapter.completionPct > 0)
        .map((chapter) => ({ chapterId: chapter.id, readAt: chapter.lastReadAt, source: 'chapter' as const })),
    ],
    resumable,
  )
  return {
    ...online,
    ebook: {
      ...online.ebook,
      chapterCount: narrowToLocal ? chapters.length : online.ebook.chapterCount,
      inLibrary: localInLibrary ?? local?.ebook.inLibrary ?? online.ebook.inLibrary,
      downloadedOnDevice: resolveDownloadedOnDevice(chapters, localRevisionIds, local?.ebook.downloadedOnDevice ?? false),
      lastChapterId: resume?.chapterId ?? null,
      lastReadAt: resume?.readAt ?? null,
      completionPct: computeBookCompletionPct(chapters),
      ...sumBookExerciseStats(chapters),
    },
    chapters,
    bookProgress: alignBookProgress(latestProgress, online.ebook.id, resume),
  }
}

function shouldReplaceStoredAnswer(
  existing: StoredEbookAnswerRow | undefined,
  candidate: StoredEbookAnswerRow,
): boolean {
  if (existing === undefined) return true
  return compareAnswerEvents(answerEventStamp(candidate), answerEventStamp(existing)) >= 0
}

export function mergeStoredAnswers(
  onlineAnswers: readonly StoredEbookAnswerRow[],
  localAnswers: readonly StoredEbookAnswerRow[],
): StoredEbookAnswerRow[] {
  const byKey = new Map<string, StoredEbookAnswerRow>()
  for (const row of onlineAnswers) {
    const key = `${row.blockId}:${row.itemId}:${String(row.exerciseVersion)}`
    if (shouldReplaceStoredAnswer(byKey.get(key), row)) {
      byKey.set(key, row)
    }
  }
  for (const row of localAnswers) {
    const key = `${row.blockId}:${row.itemId}:${String(row.exerciseVersion)}`
    if (shouldReplaceStoredAnswer(byKey.get(key), row)) {
      byKey.set(key, row)
    }
  }
  return [...byKey.values()].sort((a, b) => answerEventMs(a) - answerEventMs(b))
}

export function mergeChapterBundle(
  online: EbookChapterBundle,
  localInLibrary: boolean | null,
  localProgress: EbookChapterProgress | null,
): EbookChapterBundle {
  const chapterProgress = mergeChapterProgress(online.chapterProgress, localProgress)
  const inLibrary = localInLibrary ?? online.ebook.inLibrary
  return {
    ...online,
    ebook: {
      ...online.ebook,
      inLibrary,
    },
    chapterProgress,
  }
}
