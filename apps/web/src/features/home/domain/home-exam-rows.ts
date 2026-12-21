import { attemptProgress, type AttemptProgress } from '@/features/exams'

import type { HomeExam } from './home-plan'

export const HOME_EXAM_LIMIT = 3

export type HomeExamRow =
  | { kind: 'running'; attemptId: string; title: string; progress: AttemptProgress }
  | { kind: 'fresh'; examId: string; title: string; taken?: boolean }
  | { kind: 'history'; submitted: number | null }

export function examRows(exam: HomeExam): HomeExamRow[] {
  const rows: HomeExamRow[] = []
  const { running } = exam
  if (running !== null) {
    rows.push({ kind: 'running', attemptId: running.attemptId, title: running.examTitle, progress: attemptProgress(running.answeredCount, running.questionCount) })
  }
  const remaining = HOME_EXAM_LIMIT - rows.length
  const candidates = (exam.samples ?? [])
    .filter((sample) => running === null || sample.title !== running.examTitle)
    .map((sample, index) => ({ sample, index }))
    .sort((a, b) => Number(a.sample.taken) - Number(b.sample.taken) || a.index - b.index)
    .slice(0, remaining)
  for (const { sample } of candidates) {
    rows.push({ kind: 'fresh', examId: sample.examId, title: sample.title, taken: sample.taken })
  }
  rows.push({ kind: 'history', submitted: exam.closedAttemptCount })
  return rows
}
