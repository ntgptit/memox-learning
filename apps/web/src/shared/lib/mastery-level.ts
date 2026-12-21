export const MASTERY_LEVEL_STEPS = 5

export interface MasteryLevel {
  steps: number
  isStarted: boolean
}

export function masteryLevel(percent: number): MasteryLevel {
  const share = Number.isNaN(percent) ? 0 : Math.min(100, Math.max(0, percent))
  const steps = Math.floor((share * MASTERY_LEVEL_STEPS) / 100)
  return { steps, isStarted: steps > 0 }
}
