import { deckDisplayName, deckLearnedPercent, deckListRows, folderDeckIds, languagePairLabel, type DeckWithSummary } from '@/features/catalogue'
import { classMark, type MyAssignment, type MyClass } from '@/features/classes'
import type { ExamHomeState } from '@/features/exams'

import type { HomeStudyingDeck } from '../domain/home-blocks'
import { studyingDecks } from '../domain/home-blocks'
import { resumeLink, studyLink, type HomeLink } from '../domain/home-links'
import { homeAssignment, type HomeAssignment, type HomeDeck, type HomeExam, type HomeNext } from '../domain/home-plan'

export interface HomeDecks {
  roots: HomeDeck[]
  studying: HomeStudyingDeck[]
  learned: HomeLearned
  dueCoverOf: (deckId: string) => string | null
}

export interface HomeLearned {
  count: number
  learningCount: number
  percent: number
}

function deckInProgressPercent(summary: Pick<DeckWithSummary['summary'], 'learnedCount' | 'learningCount' | 'newCount'>): number {
  const touched = summary.learnedCount + summary.learningCount
  const total = touched + summary.newCount
  return total <= 0 ? 0 : Math.min(100, Math.round((touched * 100) / total))
}

function learnedOf(summaries: readonly Pick<DeckWithSummary['summary'], 'learnedCount' | 'learningCount' | 'newCount'>[]): HomeLearned {
  const total = summaries.reduce(
    (sum, summary) => ({ learnedCount: sum.learnedCount + summary.learnedCount, learningCount: sum.learningCount + summary.learningCount, newCount: sum.newCount + summary.newCount }),
    { learnedCount: 0, learningCount: 0, newCount: 0 },
  )
  return { count: total.learnedCount, learningCount: total.learningCount, percent: deckLearnedPercent(total) }
}

export function languageCodesOf(languages: readonly { id: number; code: string }[]): ReadonlyMap<number, string> {
  return new Map(languages.map((language) => [Number(language.id), language.code]))
}

export function homeDecksOf(
  decks: readonly DeckWithSummary[],
  locale: string,
  codes: ReadonlyMap<number, string>,
  deckIdsWithCards: ReadonlySet<string> = new Set(),
): HomeDecks {
  const folderIds = folderDeckIds(decks, deckIdsWithCards)
  const rows = deckListRows(decks, new Set(), locale).filter((row) => row.depth === 0)
  const roots = rows.map(({ deck }) => ({ id: deck.id, name: deckDisplayName(deck), dueCount: deck.summary.dueCount, newCount: deck.summary.newCount, cardCount: deck.summary.cardCount }))
  const studying = studyingDecks(
    rows.map(({ deck }) => ({
      id: deck.id,
      name: deckDisplayName(deck),
      pair: languagePairLabel(codes, deck.firstLanguageId, deck.secondLanguageId),
      termLang: codes.get(deck.firstLanguageId) ?? '',
      illustrationKey: deck.illustrationKey,
      cardCount: deck.summary.cardCount,
      isFolder: folderIds.has(deck.id),
      progressPercent: deck.summary.progressPercent,
      learnedPercent: deckLearnedPercent(deck.summary),
      inProgressPercent: deckInProgressPercent(deck.summary),
      dueCount: deck.summary.dueCount,
      newCount: deck.summary.newCount,
    })),
  )
  const covers = new Map(rows.filter(({ deck }) => deck.summary.dueCount > 0).map(({ deck }) => [deck.id, deck.summary.coverCardId]))
  return { roots, studying, learned: learnedOf(rows.map(({ deck }) => deck.summary)), dueCoverOf: (deckId) => covers.get(deckId) ?? null }
}

export function homeExamOf(state: ExamHomeState, samples: HomeExam['samples']): HomeExam | null {
  if (state.status !== 'ready') return null
  const { running, openExamCount, closedAttemptCount } = state.summary
  return {
    openExamCount,
    closedAttemptCount,
    running:
      running === null
        ? null
        : { attemptId: running.attemptId, examTitle: running.examTitle, mode: running.mode, skill: running.skill, answeredCount: running.answeredCount, questionCount: running.questionCount },
    samples: samples ?? [],
  }
}

function assignable(assignments: readonly MyAssignment[], classes: readonly MyClass[]) {
  const nameOf = new Map(classes.map((item) => [item.id, item.name]))
  return assignments.map((item) => ({ ...item, examTitle: item.examTitle ?? '', classMark: classMark(nameOf.get(item.classId) ?? item.className) }))
}

export function heroAssignmentOf(classes: readonly MyClass[], assignments: readonly MyAssignment[]): HomeAssignment | null {
  const teachers = new Map(classes.map((item) => [item.id, item.teacherName]))
  return homeAssignment(assignable(assignments, classes), (classId) => teachers.get(classId) ?? null)
}

export interface HomeClassTicket {
  id: string
  name: string
  teacher: string | null
  mark: string
  assignment: { title: string; dueAt: string | null } | null
}

export function classTicketsOf(classes: readonly MyClass[], assignments: readonly MyAssignment[]): HomeClassTicket[] {
  const todo = assignable(assignments, classes)
  return classes
    .filter((item) => item.archivedAt === null)
    .map((item) => {
      const first = homeAssignment(todo.filter((assignment) => assignment.classId === item.id))
      return { id: item.id, name: item.name, teacher: item.teacherName, mark: classMark(item.name), assignment: first === null ? null : { title: first.examTitle, dueAt: first.dueAt } }
    })
}

export function nextLinkOf(next: HomeNext): HomeLink {
  switch (next.kind) {
    case 'exam':
      return { to: '/exams/attempts/$attemptId', params: { attemptId: next.attempt.attemptId } }
    case 'resume':
      return resumeLink(next.session)
    case 'assignment':
      return { to: '/exams/$examId', params: { examId: next.assignment.examId }, search: { assignment: next.assignment.id } }
    case 'review':
      return studyLink(next.target, 'review')
    case 'learn':
      return studyLink(next.target, 'learn')
    case 'start':
      return { to: '/curated' }
  }
}

interface EbookContinueSignatureRow {
  ebookId: string
  chapterId: string
  firstChapterId?: string | null
}

function ebookSignatureOf(row: EbookContinueSignatureRow): string {
  return `${row.chapterId}/${row.firstChapterId ?? ''}`
}

export function ebookSignatureKeyOf(rows: readonly EbookContinueSignatureRow[] | null): string | null {
  if (rows === null) return null
  return rows.map((row) => `${row.ebookId}/${ebookSignatureOf(row)}`).join('|')
}

export function parseEbookSignatures(key: string | null): Map<string, string> {
  return new Map(
    (key ?? '')
      .split('|')
      .filter((entry) => entry.length > 0)
      .map((entry) => {
        const slash = entry.indexOf('/')
        return [entry.slice(0, slash), entry.slice(slash + 1)] as const
      }),
  )
}

export function attachInitialEbookSignatures<T extends { userId: string | null; epoch: number; signatures: ReadonlyMap<string, string> | null }>(
  prev: T | null,
  userId: string | null,
  epoch: number,
  signatureKey: string | null,
): T | null {
  if (prev === null || signatureKey === null) return prev
  if (prev.userId !== userId || prev.epoch !== epoch || prev.signatures !== null) return prev
  return { ...prev, signatures: parseEbookSignatures(signatureKey) }
}

export function freshEbookIdsForSnapshot(
  localRows: readonly EbookContinueSignatureRow[],
  snapshotSignatures: ReadonlyMap<string, string> | null,
): Set<string> | undefined {
  if (snapshotSignatures === null) return undefined
  return new Set(
    localRows
      .filter((row) => snapshotSignatures.get(row.ebookId) === ebookSignatureOf(row))
      .map((row) => row.ebookId),
  )
}

export function nextWhatOf(next: HomeNext): `home.next.${HomeNext['kind']}.what` {
  return `home.next.${next.kind}.what`
}

export function homeStatusOf({ listFailed, settled, firstSyncDone, deckCount }: { listFailed: boolean; settled: boolean; firstSyncDone: boolean; deckCount: number }): 'loading' | 'ready' | 'error' {
  if (listFailed) return 'error'
  if (!settled) return 'loading'
  return !firstSyncDone && deckCount === 0 ? 'loading' : 'ready'
}
