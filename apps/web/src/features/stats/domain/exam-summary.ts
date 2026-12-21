import { studyDayKey } from '@/shared/lib/dates'

export interface ExamResult {
  gradedAt: string
  score: number
  max: number
}

export interface ExamSummary {
  count: number
  latest: { score: number; max: number } | null
  change: number | null
}

export function examSummary(results: readonly ExamResult[], range: { from: string; to: string }): ExamSummary {
  const newestFirst = [...results].sort((a, b) => new Date(b.gradedAt).getTime() - new Date(a.gradedAt).getTime())
  const inPeriod = newestFirst.filter((result) => {
    const day = studyDayKey(new Date(result.gradedAt))
    return day >= range.from && day <= range.to
  })
  const latest = inPeriod[0]
  if (latest === undefined) return { count: 0, latest: null, change: null }
  const before = newestFirst[newestFirst.indexOf(latest) + 1]
  return {
    count: inPeriod.length,
    latest: { score: latest.score, max: latest.max },
    change: before !== undefined && before.max === latest.max ? latest.score - before.score : null,
  }
}
