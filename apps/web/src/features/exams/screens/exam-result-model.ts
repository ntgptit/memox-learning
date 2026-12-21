import type { ScopeFigures } from '../data/exam-overview'

export type TrendPoint = ScopeFigures['trend'][number]

export function recentOfScope(trend: readonly TrendPoint[], attemptId: string, count: number): { points: TrendPoint[]; change: number | null } {
  const at = trend.findIndex((point) => point.attemptId === attemptId)
  if (at < 0) return { points: [], change: null }
  const current = trend[at]
  const previous = trend[at - 1]
  return { points: trend.slice(Math.max(0, at + 1 - count), at + 1), change: current === undefined || previous === undefined ? null : current.totalScore - previous.totalScore }
}
