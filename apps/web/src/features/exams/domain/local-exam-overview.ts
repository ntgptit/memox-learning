import { examKindOf } from '@/shared/lib/exam-kind'

import { type AttemptRow, type FormatRow, type JsonObject, type MarkRow, type VersionRow } from './local-exam-rows'

import { formatIdOf, isLive, reviewAttempt, type HistoryEntry } from './local-exam-records'

const scopeOf = (attempt: AttemptRow) => attempt.skill ?? 'full'

export function overviewRecord(input: {
  examId: string
  versions: readonly VersionRow[]
  formats: readonly FormatRow[]
  history: readonly HistoryEntry[]
  marks: readonly MarkRow[]
  features: (version: VersionRow) => JsonObject
}): JsonObject | null {
  const { examId, versions, formats, features } = input
  const history = input.history.filter((entry) => entry.version.examId === examId)
  const version =
    versions.find((candidate) => candidate.examId === examId && isLive(candidate)) ??
    versions
      .filter((candidate) => candidate.examId === examId && history.some((entry) => entry.version.id === candidate.id))
      .toSorted((a, b) => b.version - a.version)[0]
  if (version === undefined) return null

  const closed = history.filter((entry) => entry.attempt.status !== 'in_progress')
  const scored = examKindOf(version.exam.kind) === 'practice' ? closed : closed.filter((entry) => entry.attempt.mode === 'mock')
  const sum = (values: readonly (number | null | undefined)[]) => values.reduce<number>((total, value) => total + (value ?? 0), 0)
  const scopes = [...new Set(scored.map((entry) => scopeOf(entry.attempt)))].toSorted().map((scope) => {
    const ofScope = scored.filter((entry) => scopeOf(entry.attempt) === scope)
    const scores = ofScope.map((entry) => entry.result?.totalScore ?? 0)
    const trend = ofScope
      .toSorted((a, b) => (b.attempt.submittedAt ?? '').localeCompare(a.attempt.submittedAt ?? ''))
      .slice(0, 10)
      .reverse()
      .map((entry) => ({
        attempt_id: entry.attempt.id,
        submitted_at: entry.attempt.submittedAt,
        total_score: entry.result?.totalScore ?? null,
        max_score: entry.result?.maxScore ?? null,
        level: entry.result?.level ?? null,
      }))
    return {
      scope,
      closed: ofScope.length,
      best: Math.max(...scores),
      average: Math.round(sum(scores) / scores.length),
      trend,
    }
  })

  const answers = history
    .filter((entry) => entry.version.id === version.id && entry.result !== null)
    .flatMap((entry) => entry.result?.detail ?? [])
  const perQuestion = new Map<string, { ref: string; number: number; skill: string; wrong: number; skipped: number; timeTotal: number; seen: number }>()
  for (const item of answers) {
    const ref = String(item.ref)
    const known = perQuestion.get(ref) ?? { ref, number: Number(item.number), skill: String(item.skill), wrong: 0, skipped: 0, timeTotal: 0, seen: 0 }
    known.seen += 1
    known.timeTotal += Number(item.time_ms ?? 0)
    if (item.answered === true && item.correct !== true) known.wrong += 1
    if (item.answered !== true) known.skipped += 1
    perQuestion.set(ref, known)
  }
  const questions = [...perQuestion.values()]
  const pointer = (question: (typeof questions)[number] | undefined, count: (q: (typeof questions)[number]) => number) =>
    question === undefined ? null : { ref: question.ref, number: question.number, count: count(question), attempt_id: reviewAttempt(history, version.id, question.skill) }
  const hardest = questions
    .filter((question) => question.wrong > 0)
    .toSorted((a, b) => b.wrong - a.wrong || b.timeTotal / b.seen - a.timeTotal / a.seen || a.number - b.number)[0]
  const mostSkipped = questions.filter((question) => question.skipped > 0).toSorted((a, b) => b.skipped - a.skipped || a.number - b.number)[0]

  const marksOfExam = input.marks.filter((mark) => versions.some((candidate) => candidate.id === mark.versionId && candidate.examId === examId))
  const lastActivity = history.map((entry) => entry.attempt.lastActivityAt).toSorted().at(-1) ?? null
  return {
    exam: { id: examId, ...version.exam },
    format: { id: formatIdOf(version, formats), ...version.format },
    version: {
      id: version.id,
      version: version.version,
      open: isLive(version),
      published_at: version.publishedAt,
      sections: version.sections,
      audio_mode: version.exam.audio_mode ?? null,
      features: features(version),
      question_count: version.totalQuestions,
    },
    stats: {
      attempts: history.length,
      closed: closed.length,
      correct: sum(history.map((entry) => entry.result?.correctCount)),
      answered: sum(history.map((entry) => entry.result?.answeredCount)),
      questions: sum(history.map((entry) => entry.result?.questionCount)),
      duration_ms: sum(history.map((entry) => entry.result?.durationMs)),
      last_activity_at: lastActivity,
    },
    open: history
      .filter((entry) => entry.attempt.status === 'in_progress')
      .toSorted((a, b) => b.attempt.startedAt.localeCompare(a.attempt.startedAt))
      .map((entry) => ({
        attempt_id: entry.attempt.id,
        version: entry.version.version,
        mode: entry.attempt.mode,
        skill: entry.attempt.skill,
        started_at: entry.attempt.startedAt,
        deadline_at: entry.attempt.deadlineAt,
        answered: entry.answered,
      })),
    scopes,
    recent: history
      .toSorted((a, b) => b.attempt.startedAt.localeCompare(a.attempt.startedAt))
      .slice(0, 3)
      .map((entry) => ({
        attempt_id: entry.attempt.id,
        version: entry.version.version,
        mode: entry.attempt.mode,
        skill: entry.attempt.skill,
        status: entry.attempt.status,
        started_at: entry.attempt.startedAt,
        submitted_at: entry.attempt.submittedAt,
        total_score: entry.result?.totalScore ?? null,
        max_score: entry.result?.maxScore ?? null,
        correct_count: entry.result?.correctCount ?? null,
        question_count: entry.result?.questionCount ?? null,
        level: entry.result?.level ?? null,
        duration_ms: entry.result?.durationMs ?? null,
      })),
    review: { hardest: pointer(hardest, (q) => q.wrong), most_skipped: pointer(mostSkipped, (q) => q.skipped) },
    marks: { bookmarks: marksOfExam.filter((mark) => mark.bookmarked).length, notes: marksOfExam.filter((mark) => mark.note.trim() !== '').length },
  }
}
