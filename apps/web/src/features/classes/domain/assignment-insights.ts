export type ScoreBandId = 'high' | 'good' | 'fair' | 'low'

export interface ScoreBand {
  id: ScoreBandId
  count: number
  share: number
}

export interface ScoreSample {
  total: number
  max: number
}

export interface AssignmentInsights {
  submissionShare: number
  scoredCount: number
  averagePercent: number | null
  averageScore: ScoreSample | null
  highest: ScoreSample | null
  lowest: ScoreSample | null
  bands: readonly ScoreBand[]
}

const BAND_ORDER: readonly ScoreBandId[] = ['high', 'good', 'fair', 'low']
const FLOAT_EPSILON = 1e-9

function bandOf(percent: number): ScoreBandId {
  const normalized = percent + FLOAT_EPSILON
  if (normalized >= 80) return 'high'
  if (normalized >= 60) return 'good'
  if (normalized >= 40) return 'fair'
  return 'low'
}

export function parseScoreText(score: string | null): ScoreSample | null {
  if (score === null) return null
  const match = /^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/.exec(score)
  if (match === null) return null
  const total = Number(match[1])
  const max = Number(match[2])
  if (!Number.isFinite(total) || !Number.isFinite(max) || max <= 0) return null
  return { total, max }
}

export function assignmentInsightsOf(done: number, total: number, scores: readonly ScoreSample[]): AssignmentInsights {
  const valid = scores.filter((item) => item.max > 0)
  const submissionShare = total <= 0 ? 0 : Math.min(1, Math.max(0, done / total))
  const counts: Record<ScoreBandId, number> = { high: 0, good: 0, fair: 0, low: 0 }
  let percentSum = 0
  let highest: ScoreSample | null = null
  let lowest: ScoreSample | null = null
  let highestRatio = -1
  let lowestRatio = 2

  for (const sample of valid) {
    const ratio = Math.min(1, Math.max(0, sample.total / sample.max))
    const pct = ratio * 100
    percentSum += pct
    counts[bandOf(pct)] += 1
    if (ratio > highestRatio || (ratio === highestRatio && highest !== null && sample.total > highest.total)) {
      highestRatio = ratio
      highest = sample
    }
    if (ratio < lowestRatio || (ratio === lowestRatio && lowest !== null && sample.total < lowest.total)) {
      lowestRatio = ratio
      lowest = sample
    }
  }

  const scoredCount = valid.length
  const firstMax = valid[0]?.max ?? null
  const sameMax = firstMax !== null && valid.every((item) => item.max === firstMax)
  const averageScore =
    scoredCount === 0 || !sameMax || firstMax === null
      ? null
      : { total: Math.round((valid.reduce((sum, item) => sum + item.total, 0) / scoredCount) * 10) / 10, max: firstMax }

  return {
    submissionShare,
    scoredCount,
    averagePercent: scoredCount === 0 ? null : Math.round(percentSum / scoredCount + FLOAT_EPSILON),
    averageScore,
    highest,
    lowest,
    bands: BAND_ORDER.map((id) => ({ id, count: counts[id], share: scoredCount === 0 ? 0 : counts[id] / scoredCount })),
  }
}
