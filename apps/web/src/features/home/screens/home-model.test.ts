import { describe, expect, it } from 'vitest'

import { deckLearnedPercent, type DeckWithSummary } from '@/features/catalogue'
import type { MyAssignment, MyClass } from '@/features/classes'
import { reconcileContinueEbooks, type ContinueReadingEbook, type OnlineContinueEbooks } from '@/features/ebooks'

import {
  attachInitialEbookSignatures,
  classTicketsOf,
  ebookSignatureKeyOf,
  freshEbookIdsForSnapshot,
  homeDecksOf,
  homeExamOf,
  homeStatusOf,
  languageCodesOf,
  nextLinkOf,
  nextWhatOf,
  parseEbookSignatures,
} from './home-model'

const summary = { cardCount: 0, newCount: 0, dueCount: 0, learnedCount: 0, progressPercent: 0, subDeckCount: 0, learningCount: 0, playableCount: 0, earlyLearningCount: 0, lateLearningCount: 0, coverCardId: null }

function deck(id: string, name: string, over: Partial<{ parentId: string | null; isHidden: boolean; dueCount: number; newCount: number; cardCount: number; progressPercent: number; coverCardId: string | null }> = {}): DeckWithSummary {
  return {
    id,
    parentId: over.parentId ?? null,
    firstLanguageId: 1,
    secondLanguageId: 2,
    firstName: name,
    secondName: '',
    author: null,
    place: null,
    note: null,
    link: null,
    isHidden: over.isHidden ?? false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    summary: { ...summary, dueCount: over.dueCount ?? 0, newCount: over.newCount ?? 0, cardCount: over.cardCount ?? 0, progressPercent: over.progressPercent ?? 0, coverCardId: over.coverCardId ?? null },
    coverText: null,
  } as DeckWithSummary
}

describe('languageCodesOf (defect 2026-12-10-home-cover-pair-question-marks)', () => {
  it('keys the codes by the number a deck holds, though SQLite gives the catalogue id back as text', () => {
    const codes = languageCodesOf([
      { id: '1' as unknown as number, code: 'en' },
      { id: 2, code: 'vi' },
    ])
    expect(codes.get(1)).toBe('en')
    expect(codes.get(2)).toBe('vi')
  })
})

describe('homeDecksOf', () => {
  const codes = new Map([
    [1, 'ko'],
    [2, 'vi'],
  ])

  it('gives the root decks to the plan, the studying covers and the due cover card of each root', () => {
    const decks = [
      deck('a', 'Món ăn', { dueCount: 6, newCount: 2, cardCount: 12, progressPercent: 33, coverCardId: 'card-a' }),
      deck('b', 'Con', { parentId: 'a', dueCount: 6, cardCount: 6 }),
      deck('c', 'Rỗng'),
      deck('d', 'Du lịch', { newCount: 10, cardCount: 24, progressPercent: 33 }),
    ]
    const result = homeDecksOf(decks, 'vi', codes)
    expect(result.roots.map((item) => item.id)).toEqual(['d', 'a', 'c'])
    expect(result.roots.find((item) => item.id === 'a')).toEqual({ id: 'a', name: 'Món ăn', dueCount: 6, newCount: 2, cardCount: 12 })
    expect(result.studying.map((item) => item.id)).toEqual(['a', 'd'])
    expect(result.studying[0]).toMatchObject({ pair: 'KO → VI', termLang: 'ko', cardCount: 12, progressPercent: 33, dueCount: 6 })
    expect(result.dueCoverOf('a')).toBe('card-a')
    expect(result.dueCoverOf('d')).toBeNull()
  })

  it('gives each studying deck the learnt share every screen shows and its in-progress touched share, not its BR-CAT-01 average', () => {
    const learnt = deck('a', 'Món ăn', { cardCount: 4, newCount: 2, progressPercent: 90 })
    learnt.summary.learnedCount = 1
    learnt.summary.learningCount = 1
    const [first] = homeDecksOf([learnt], 'vi', codes).studying
    expect(first?.learnedPercent).toBe(deckLearnedPercent(learnt.summary))
    expect(first?.learnedPercent).toBe(25)
    expect(first?.inProgressPercent).toBe(50)
  })

  it('adds up the learnt and learning cards of the root decks once, with the share of their sum by the deck formula (ST-C-HOME-ACTIVITY)', () => {
    const korean = deck('a', 'Món ăn', { cardCount: 10, newCount: 4 })
    korean.summary = { ...korean.summary, learnedCount: 5, learningCount: 1 }
    const child = deck('b', 'Con', { parentId: 'a', cardCount: 4, newCount: 2 })
    child.summary = { ...child.summary, learnedCount: 2, learningCount: 0 }
    const english = deck('d', 'Du lịch', { cardCount: 10, newCount: 7 })
    english.summary = { ...english.summary, learnedCount: 1, learningCount: 2 }
    const { learned } = homeDecksOf([korean, child, english], 'vi', codes)
    expect(learned).toEqual({ count: 6, learningCount: 3, percent: deckLearnedPercent({ learnedCount: 6, learningCount: 3, newCount: 11 }) })
    expect(learned.percent).toBe(30)
  })

  it('reads nothing learnt without decks', () => {
    expect(homeDecksOf([], 'vi', codes).learned).toEqual({ count: 0, learningCount: 0, percent: 0 })
  })

  it('derives folder role consistently for hidden-only children and legacy mixed parents with own cards', () => {
    const folder = deck('folder', 'Mẹ chuẩn', { dueCount: 2, cardCount: 4 })
    const hiddenChild = deck('hidden-child', 'Con ẩn', { parentId: 'folder', isHidden: true, dueCount: 2, cardCount: 4 })
    const legacy = deck('legacy', 'Mẹ hỗn hợp', { dueCount: 1, cardCount: 5 })
    const legacyChild = deck('legacy-child', 'Con hỗn hợp', { parentId: 'legacy', cardCount: 2 })
    const { studying } = homeDecksOf([folder, hiddenChild, legacy, legacyChild], 'vi', codes, new Set(['hidden-child', 'legacy', 'legacy-child']))
    expect(studying.find((item) => item.id === 'folder')?.isFolder).toBe(true)
    expect(studying.find((item) => item.id === 'legacy')?.isFolder).toBe(false)
  })
})

describe('homeExamOf', () => {
  it('is nothing while the summary is read or unavailable', () => {
    expect(homeExamOf({ status: 'loading' }, [])).toBeNull()
    expect(homeExamOf({ status: 'unavailable' }, [])).toBeNull()
  })

  it('carries the running attempt and the samples', () => {
    const running = { attemptId: 't1', examId: 'e1', examTitle: 'TOPIK I kỳ 102', version: 1, isCurrentVersion: true, mode: 'mock' as const, skill: 'reading' as const, status: 'open', startedAt: '', deadlineAt: null, submittedAt: null, totalScore: null, maxScore: null, correctCount: null, answeredCount: 23, questionCount: 70, level: null, durationMs: null }
    const exam = homeExamOf({ status: 'ready', summary: { running: running as never, openExamCount: 2, closedAttemptCount: 3 } }, [{ examId: 'e2', title: 'TOPIK II kỳ 96', questionCount: 50, skills: ['reading'], taken: false }])
    expect(exam).toEqual({
      openExamCount: 2,
      closedAttemptCount: 3,
      running: { attemptId: 't1', examTitle: 'TOPIK I kỳ 102', mode: 'mock', skill: 'reading', answeredCount: 23, questionCount: 70 },
      samples: [{ examId: 'e2', title: 'TOPIK II kỳ 96', questionCount: 50, skills: ['reading'], taken: false }],
    })
  })
})

describe('classTicketsOf', () => {
  const lan: MyClass = { id: 'c1', name: 'Lớp Sơ cấp 2A', teacherName: 'Cô Lan', joinedAt: '', archivedAt: null, showStudentList: false, illustrationKey: null }
  const minh: MyClass = { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', teacherName: null, joinedAt: '', archivedAt: null, showStudentList: false, illustrationKey: null }
  const given = (id: string, classId: string, dueAt: string | null, over: Partial<MyAssignment> = {}): MyAssignment =>
    ({ id, classId, versionId: 'v', examId: `e-${id}`, examTitle: `Đề ${id}`, mode: 'practice', opensAt: null, dueAt, maxAttempts: null, gradingPolicy: 'best', status: 'open', className: '', countedAttempts: 0, attemptsLeft: null, score: null, ...over }) as MyAssignment

  it('gives each class its mark, teacher and the assignment due soonest still to do', () => {
    const tickets = classTicketsOf([lan, minh], [given('x', 'c1', '2026-12-12T00:00:00Z'), given('y', 'c1', '2026-12-11T00:00:00Z'), given('z', 'c1', '2026-12-10T00:00:00Z', { countedAttempts: 1 })])
    expect(tickets).toEqual([
      { id: 'c1', name: 'Lớp Sơ cấp 2A', teacher: 'Cô Lan', mark: '2A', assignment: { title: 'Đề y', dueAt: '2026-12-11T00:00:00Z' } },
      { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', teacher: null, mark: expect.any(String), assignment: null },
    ])
  })

  it('leaves archived classes out', () => {
    expect(classTicketsOf([{ ...lan, archivedAt: '2026-01-01' }], [])).toEqual([])
  })
})

describe('nextLinkOf and nextWhatOf', () => {
  it('leads each slide to its work', () => {
    expect(nextLinkOf({ kind: 'exam', attempt: { attemptId: 't1', examTitle: '', mode: 'mock', skill: null, answeredCount: 0, questionCount: 1 } })).toEqual({ to: '/exams/attempts/$attemptId', params: { attemptId: 't1' } })
    expect(nextLinkOf({ kind: 'assignment', assignment: { id: 'a1', examId: 'e1', examTitle: '', className: '', mode: 'mock', dueAt: null, attemptsLeft: null } })).toEqual({ to: '/exams/$examId', params: { examId: 'e1' }, search: { assignment: 'a1' } })
    expect(nextLinkOf({ kind: 'review', count: 3, deckCount: 2, target: { kind: 'today' }, decks: [] })).toEqual({ to: '/study/today' })
    expect(nextLinkOf({ kind: 'learn', count: 3, deckCount: 1, target: { kind: 'deck', deckId: 'd' }, decks: [] })).toEqual({ to: '/decks/$deckId/learn', params: { deckId: 'd' } })
    expect(nextLinkOf({ kind: 'start' })).toEqual({ to: '/curated' })
    expect(nextWhatOf({ kind: 'start' })).toBe('home.next.start.what')
  })
})

describe('home continue-ebook signature hydration', () => {
  const row = (ebookId: string, chapterId: string, firstChapterId: string | null, isFinished = false): ContinueReadingEbook => ({
    ebookId,
    title: ebookId,
    seriesTitle: 'S',
    level: null,
    chapterId,
    chapterTitle: chapterId,
    chapterNumber: 1,
    chapterCount: 2,
    completionPct: isFinished ? 100 : 50,
    coverMediaId: null,
    readAt: '2026-12-16T00:00:00Z',
    firstChapterId,
    isFinished,
  })

  it('hydrates epoch-0 signatures when API settles before SQLite ready so dropping another book still reconciles continue and replay', () => {
    const serverSnapshot: OnlineContinueEbooks = {
      rows: [row('e', 'A', 'A')],
      readableChapterIdsByBook: new Map([['e', new Set(['A'])]]),
    }

    const fromLoading = { userId: 'u1', epoch: 0, signatures: null as ReadonlyMap<string, string> | null, snapshot: serverSnapshot }

    const initialContinue = [row('e', 'B', 'A'), row('f', 'D', 'D')]
    const hydratedContinue = attachInitialEbookSignatures(fromLoading, 'u1', 0, ebookSignatureKeyOf(initialContinue))
    expect(hydratedContinue?.signatures).toEqual(parseEbookSignatures('e/B/A|f/D/D'))

    const afterDropDContinue = [row('e', 'B', 'A')]
    const reconciledContinue = reconcileContinueEbooks(afterDropDContinue, hydratedContinue?.snapshot ?? null, {
      includeOnlineOnly: false,
      freshBookIds: freshEbookIdsForSnapshot(afterDropDContinue, hydratedContinue?.signatures ?? null),
      limit: 4,
    })
    expect(reconciledContinue[0]?.chapterId).toBe('A')
    expect(reconciledContinue[0]?.firstChapterId).toBe('A')

    const initialReplay = [row('e', 'A', 'B', true), row('f', 'D', 'D')]
    const hydratedReplay = attachInitialEbookSignatures(fromLoading, 'u1', 0, ebookSignatureKeyOf(initialReplay))
    const afterDropDReplay = [row('e', 'A', 'B', true)]
    const reconciledReplay = reconcileContinueEbooks(afterDropDReplay, hydratedReplay?.snapshot ?? null, {
      includeOnlineOnly: false,
      freshBookIds: freshEbookIdsForSnapshot(afterDropDReplay, hydratedReplay?.signatures ?? null),
      limit: 4,
    })
    expect(reconciledReplay[0]?.chapterId).toBe('A')
    expect(reconciledReplay[0]?.firstChapterId).toBe('A')

    const afterEChanged = [row('e', 'C', 'A')]
    const reconciledEChanged = reconcileContinueEbooks(afterEChanged, hydratedContinue?.snapshot ?? null, {
      includeOnlineOnly: false,
      freshBookIds: freshEbookIdsForSnapshot(afterEChanged, hydratedContinue?.signatures ?? null),
      limit: 4,
    })
    expect(reconciledEChanged[0]?.chapterId).toBe('C')
  })

  it('does not overwrite already-captured signatures or mismatched user/epoch snapshots', () => {
    const emptySnapshot: OnlineContinueEbooks = {
      rows: [],
      readableChapterIdsByBook: new Map(),
    }
    const readyEmpty = attachInitialEbookSignatures(
      { userId: 'u1', epoch: 0, signatures: null as ReadonlyMap<string, string> | null, snapshot: emptySnapshot },
      'u1',
      0,
      ebookSignatureKeyOf([]),
    )
    expect(readyEmpty?.signatures).toEqual(new Map())
    expect(attachInitialEbookSignatures(readyEmpty, 'u1', 0, 'e/B/A')).toBe(readyEmpty)

    const loadingSnap = { userId: 'u1', epoch: 0, signatures: null as ReadonlyMap<string, string> | null, snapshot: emptySnapshot }
    expect(attachInitialEbookSignatures(loadingSnap, 'u2', 0, 'e/B/A')).toBe(loadingSnap)
    expect(attachInitialEbookSignatures(loadingSnap, 'u1', 1, 'e/B/A')).toBe(loadingSnap)
  })
})

describe('homeStatusOf', () => {
  it('waits for the first sync instead of showing the start screen to an account with no deck yet on this device', () => {
    expect(homeStatusOf({ listFailed: false, settled: true, firstSyncDone: false, deckCount: 0 })).toBe('loading')
    expect(homeStatusOf({ listFailed: false, settled: true, firstSyncDone: true, deckCount: 0 })).toBe('ready')
  })

  it('shows decks already on the device before the sync finishes', () => {
    expect(homeStatusOf({ listFailed: false, settled: true, firstSyncDone: false, deckCount: 3 })).toBe('ready')
  })

  it('keeps loading until local and remote reads settle, and reports a failed deck list', () => {
    expect(homeStatusOf({ listFailed: false, settled: false, firstSyncDone: true, deckCount: 3 })).toBe('loading')
    expect(homeStatusOf({ listFailed: true, settled: false, firstSyncDone: false, deckCount: 0 })).toBe('error')
  })
})
