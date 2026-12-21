import type { AttemptRow } from '../data/exam-catalogue'
import { scopeOf, type Scope } from '../domain/exam-model'
import type { ProgressPoint } from '../domain/result-summary'

export function historyOfScope(rows: readonly AttemptRow[], scope: Scope): { closed: AttemptRow[]; running: AttemptRow[] } {
  const ofScope = rows.filter((row) => scopeOf(row) === scope)
  return { closed: ofScope.filter((row) => row.status !== 'in_progress'), running: ofScope.filter((row) => row.status === 'in_progress') }
}

export function scalesOf(points: readonly Pick<ProgressPoint, 'attemptId' | 'blueprintVersion' | 'scaleVersion'>[]): ReadonlyMap<string, string> {
  return new Map(points.map((point) => [point.attemptId, `${point.blueprintVersion}:${point.scaleVersion}`]))
}

export interface HistoryFigures {
  best: number
  average: number
  maxScore: number | null
  change: number | null
  otherScale: ReadonlySet<string>
}

function scaleKeyOf(row: AttemptRow, scales: ReadonlyMap<string, string>): string | undefined {
  const fromMap = scales.get(row.attemptId)
  if (fromMap !== undefined) return fromMap
  if (row.blueprintVersion !== undefined && row.blueprintVersion !== null && row.scaleVersion !== undefined && row.scaleVersion !== null) {
    return `${row.blueprintVersion}:${row.scaleVersion}`
  }
  return undefined
}

export function historyFigures(closed: readonly AttemptRow[], scales: ReadonlyMap<string, string> = new Map()): HistoryFigures | null {
  const scored = closed.filter((row) => row.mode === 'mock' && row.totalScore !== null)
  const latestScale = scored[0] === undefined ? undefined : scaleKeyOf(scored[0], scales)
  const differs = (row: AttemptRow) => {
    const key = scaleKeyOf(row, scales)
    return latestScale !== undefined && key !== undefined && key !== latestScale
  }
  const scores = scored.filter((row) => !differs(row)).map((row) => row.totalScore as number)
  const [latest, previous] = scores
  if (latest === undefined) return null
  return {
    best: Math.max(...scores),
    average: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
    maxScore: scored[0]?.maxScore ?? null,
    change: previous === undefined ? null : latest - previous,
    otherScale: new Set(scored.filter(differs).map((row) => row.attemptId)),
  }
}
