import type { SupabaseClient } from '@supabase/supabase-js'

type Numeric = number | string

export interface ExamVersionReport {
  versionId: string
  version: number
  unpublishedAt: string | null
  attempts: number
  finished: number
  mockFinished: number
  practiceFinished: number
  averageScore: number | null
  bestScore: number | null
  firstNumber: number
  questions: Readonly<Record<string, { answered: number; correct: number }>>
}

interface VersionReportRecord {
  version_id: string
  version: number
  unpublished_at: string | null
  attempts: Numeric
  finished: Numeric
  mock_finished: Numeric
  practice_finished: Numeric
  average_score: Numeric | null
  best_score: number | null
  first_number?: Numeric | null
  questions: Record<string, { answered: Numeric; correct: Numeric }>
}

export async function readExamReport(client: SupabaseClient, examId: string): Promise<ExamVersionReport[]> {
  const { data, error } = await client.rpc('fc_exams_get_exam_report', { p_exam: examId })
  if (error) throw error
  return (data as VersionReportRecord[]).map((record) => ({
    versionId: record.version_id,
    version: record.version,
    unpublishedAt: record.unpublished_at,
    attempts: Number(record.attempts),
    finished: Number(record.finished),
    mockFinished: Number(record.mock_finished),
    practiceFinished: Number(record.practice_finished),
    averageScore: record.average_score === null ? null : Number(record.average_score),
    bestScore: record.best_score,
    firstNumber: Number(record.first_number ?? 1),
    questions: Object.fromEntries(Object.entries(record.questions).map(([ref, row]) => [ref, { answered: Number(row.answered), correct: Number(row.correct) }])),
  }))
}
