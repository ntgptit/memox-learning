export interface HomeDeck {
  id: string
  name: string
  dueCount: number
  newCount: number
  cardCount: number
}

export type StudyTarget = { kind: 'deck'; deckId: string } | { kind: 'today' }

export interface HomeExam {
  openExamCount: number | null
  closedAttemptCount: number | null
  running: HomeRunningExam | null
  samples?: readonly { examId: string; title: string; questionCount: number; skills: readonly ('listening' | 'reading')[]; taken?: boolean }[]
}

export function examTilesFrom(exam: HomeExam): HomeExam | null {
  return exam.openExamCount === 0 && exam.closedAttemptCount === 0 && exam.running === null ? null : exam
}

export interface HomeRunningExam {
  attemptId: string
  examTitle: string
  mode: 'practice' | 'mock'
  skill: 'listening' | 'reading' | null
  answeredCount: number
  questionCount: number
}

export interface HomeResumeSession {
  deckId: string | null
  languagePair: { firstLanguageId: number; secondLanguageId: number } | null
  deckName: string | null
  step: string
  doneCards: number
  totalCards: number
  learningPercent: number
  cardId?: string | null
}

export interface HomeDeckWork {
  id: string
  name: string
  count: number
}

export const NEXT_DECK_LIMIT = 3

export interface HomeAssignment {
  id: string
  examId: string
  examTitle: string
  className: string
  teacherName?: string | null
  mode: 'practice' | 'mock'
  dueAt: string | null
  attemptsLeft: number | null
  classMark?: string
}

export interface HomeNextCard {
  deckName: string
  text: string
  transcription: string | null
  lang: string
  meaning?: string | null
  meaningLang?: string
}

export type HomeNext =
  | { kind: 'exam'; attempt: HomeRunningExam }
  | { kind: 'resume'; session: HomeResumeSession; card?: HomeNextCard }
  | { kind: 'assignment'; assignment: HomeAssignment }
  | { kind: 'review'; count: number; deckCount: number; target: StudyTarget; decks: HomeDeckWork[]; card?: HomeNextCard }
  | { kind: 'learn'; count: number; deckCount: number; target: StudyTarget; decks: HomeDeckWork[]; card?: HomeNextCard }
  | { kind: 'start' }

export interface HomePlan {
  next: HomeNext
  nexts: HomeNext[]
}

function targetOf(decks: readonly HomeDeck[], has: (deck: HomeDeck) => boolean): { count: number; deckCount: number; target: StudyTarget; decks: HomeDeckWork[] } {
  const withWork = decks.filter(has)
  const only = withWork.length === 1 ? withWork[0] : undefined
  const countOf = (deck: HomeDeck) => (has === hasDue ? deck.dueCount : deck.newCount)
  const listed = withWork
    .map((deck) => ({ id: deck.id, name: deck.name, count: countOf(deck) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, NEXT_DECK_LIMIT)
  return {
    count: withWork.reduce((sum, deck) => sum + countOf(deck), 0),
    deckCount: withWork.length,
    target: only === undefined ? { kind: 'today' } : { kind: 'deck', deckId: only.id },
    decks: listed,
  }
}

const hasDue = (deck: HomeDeck) => deck.dueCount > 0
const hasNew = (deck: HomeDeck) => deck.newCount > 0

export function homeNexts(decks: readonly HomeDeck[], exam: HomeExam | null = null, resume: HomeResumeSession | null = null, assignment: HomeAssignment | null = null): HomeNext[] {
  const nexts: HomeNext[] = []
  const running = exam?.running ?? null
  if (running?.mode === 'mock') nexts.push({ kind: 'exam', attempt: running })
  if (resume !== null) nexts.push({ kind: 'resume', session: resume })
  if (assignment !== null) nexts.push({ kind: 'assignment', assignment })
  const review = targetOf(decks, hasDue)
  if (review.count > 0) nexts.push({ kind: 'review', ...review })
  if (running?.mode === 'practice') nexts.push({ kind: 'exam', attempt: running })
  const learn = targetOf(decks, hasNew)
  if (learn.count > 0) nexts.push({ kind: 'learn', ...learn })
  return nexts.length === 0 ? [{ kind: 'start' }] : nexts
}

export function homeNext(decks: readonly HomeDeck[], exam: HomeExam | null = null, resume: HomeResumeSession | null = null, assignment: HomeAssignment | null = null): HomeNext {
  return homeNexts(decks, exam, resume, assignment)[0]!
}

export function homePlan(decks: readonly HomeDeck[], exam: HomeExam | null = null, resume: HomeResumeSession | null = null, assignment: HomeAssignment | null = null): HomePlan {
  const nexts = homeNexts(decks, exam, resume, assignment)
  return { next: nexts[0]!, nexts }
}

export function homeAssignment<T extends HomeAssignment & { status: string; countedAttempts: number; classId?: string; classMark?: string }>(assignments: readonly T[], teacherOf: (classId: string) => string | null = () => null): HomeAssignment | null {
  const todo = assignments.filter((item) => item.status !== 'scheduled' && item.status !== 'closed' && item.status !== 'revoked' && item.countedAttempts === 0 && item.attemptsLeft !== 0)
  const sorted = [...todo].sort((a, b) => (a.dueAt === null ? 1 : 0) - (b.dueAt === null ? 1 : 0) || (a.dueAt ?? '').localeCompare(b.dueAt ?? ''))
  const first = sorted[0]
  return first === undefined
    ? null
    : {
        id: first.id,
        examId: first.examId,
        examTitle: first.examTitle,
        className: first.className,
        teacherName: first.classId === undefined ? null : teacherOf(first.classId),
        mode: first.mode,
        dueAt: first.dueAt,
        attemptsLeft: first.attemptsLeft,
        ...(first.classMark === undefined ? {} : { classMark: first.classMark }),
      }
}
