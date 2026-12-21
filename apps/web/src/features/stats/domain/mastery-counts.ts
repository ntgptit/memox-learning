import { masteryLevel, MASTERY_LEVEL_STEPS } from '@/shared/lib/mastery-level'

export type MasterySteps = 0 | 1 | 2 | 3 | 4 | 5

export const MASTERY_LEVEL_ROWS: readonly MasterySteps[] = [5, 4, 3, 2, 1, 0]

export interface MasteryCounts {
  total: number
  bySteps: Record<MasterySteps, number>
}

export function masteryCounts(rows: readonly { percent: number; cards: number }[]): MasteryCounts {
  const bySteps: Record<MasterySteps, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let total = 0
  for (const row of rows) {
    const steps = Math.min(MASTERY_LEVEL_STEPS, masteryLevel(row.percent).steps) as MasterySteps
    bySteps[steps] += row.cards
    total += row.cards
  }
  return { total, bySteps }
}
