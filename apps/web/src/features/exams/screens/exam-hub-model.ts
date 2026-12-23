import type { AttemptRow, PublishedExam } from '../data/exam-catalogue'
import type { ReadinessData } from '../domain/local-readiness'
import type { ExamHubStageItem } from '../ui/exam-hub-stage'
import type { ExamHubGroup } from '../ui/exam-hub-view'
import type { OpenAttemptItem } from '../ui/open-attempt-row'

export interface FormatExams {
  formatId: string
  exams: readonly PublishedExam[]
}

function examEditionNumber(title: string): number {
  const koreanEdition = title.match(/제?\s*(\d+)\s*회/)
  if (koreanEdition !== null) return Number(koreanEdition[1])
  const numbers = title.match(/\d+/g)
  if (numbers === null || numbers.length === 0) return -1
  return Math.max(...numbers.map(Number))
}

function newestFirst(formats: readonly FormatExams[], kind: PublishedExam['kind']) {
  return formats
    .flatMap((format) => format.exams.filter((exam) => exam.kind === kind).map((exam) => ({ exam, formatId: format.formatId })))
    .map((entry, index) => ({ ...entry, index, edition: examEditionNumber(entry.exam.title) }))
    .sort((a, b) => b.edition - a.edition || a.index - b.index)
}

function groupOf(formats: readonly FormatExams[], kind: PublishedExam['kind'], limit: number): ExamHubGroup {
  const all = newestFirst(formats, kind)
  const formatIds = new Set(all.map((entry) => entry.formatId))
  const sorted = all.map((entry) => entry.exam)
  return { items: sorted.slice(0, limit), allItems: sorted, hidden: Math.max(0, sorted.length - limit), moreFormatId: formatIds.size === 1 ? (all[0]?.formatId ?? null) : null }
}

export function buildHubGroups(formats: readonly FormatExams[], limit: number): { tests: ExamHubGroup; practices: ExamHubGroup } {
  return { tests: groupOf(formats, 'test', limit), practices: groupOf(formats, 'practice', limit) }
}

function newestExamOf(format: FormatExams): PublishedExam | null {
  const tests = newestFirst([format], 'test')
  const pool = tests.length > 0 ? tests : newestFirst([format], 'practice')
  const untaken = pool.find(({ exam }) => exam.myAttempts + exam.myOpenAttempts === 0)
  return (untaken ?? pool[0])?.exam ?? null
}

export function hubStageOf(open: readonly AttemptRow[], formats: readonly FormatExams[], now: number): ExamHubStageItem | null {
  const latest = open[0]
  if (latest !== undefined) return { kind: 'resume', attempt: openAttemptItem(latest, now), others: open.length - 1 }
  const format = formats.find((each) => each.exams.length > 0)
  const exam = format === undefined ? null : newestExamOf(format)
  return exam === null ? null : { kind: 'newest', exam }
}

export function openAttemptItem(row: AttemptRow, now: number): OpenAttemptItem {
  const deadline = row.deadlineAt === null ? null : Date.parse(row.deadlineAt)
  const practiceLeft = row.practiceTimeLeftMs ?? null
  return {
    attemptId: row.attemptId,
    title: row.examTitle,
    mode: row.mode,
    skill: row.skill,
    answered: row.answeredCount,
    total: row.questionCount,
    minutesLeft:
      deadline !== null && !Number.isNaN(deadline)
        ? Math.max(0, Math.ceil((deadline - now) / 60_000))
        : practiceLeft === null
          ? null
          : Math.max(0, Math.ceil(practiceLeft / 60_000)),
  }
}

export function readinessFormatOf<F extends { id: string }>(formats: readonly F[], target: { formatId: string } | null, targetsStatus: 'loading' | 'error' | 'ready'): F | null {
  if (targetsStatus !== 'ready') return null
  return formats.find((format) => format.id === target?.formatId) ?? formats[0] ?? null
}

export function scaleLevelsOf(readiness: Readonly<Record<string, ReadinessData>>): Record<string, number[]> {
  const levels: Record<string, number[]> = {}
  for (const [formatId, data] of Object.entries(readiness)) {
    if (data.levelBands.length > 0) levels[formatId] = data.levelBands.map((band) => band.level)
  }
  return levels
}
