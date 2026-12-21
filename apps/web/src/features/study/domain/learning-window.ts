import { shuffled } from '@/shared/lib/shuffle'

export const LEARNING_WINDOW_SIZES = [5, 10, 15, 20] as const
export type LearningWindowSize = (typeof LEARNING_WINDOW_SIZES)[number]
export const DEFAULT_LEARNING_WINDOW_SIZE: LearningWindowSize = 5

export function isLearningWindowSize(value: number): value is LearningWindowSize {
  return (LEARNING_WINDOW_SIZES as readonly number[]).includes(value)
}

export interface LearningCandidate {
  cardId: string
  passedGames: number
}

export interface LearningWindowOptions {
  size: LearningWindowSize
  shuffle: boolean
  random?: () => number
}

export function selectLearningWindow(candidates: readonly LearningCandidate[], options: LearningWindowOptions): string[] {
  const random = options.random ?? Math.random
  const started = candidates.filter((candidate) => candidate.passedGames > 0)
  const fresh = candidates.filter((candidate) => candidate.passedGames === 0)

  const startedOrdered = [...started].sort((a, b) => b.passedGames - a.passedGames)
  const picked = startedOrdered.slice(0, options.size)
  const freshPicked = options.shuffle ? shuffled(fresh, random) : fresh
  const window = [...picked, ...freshPicked.slice(0, options.size - picked.length)]

  if (!options.shuffle) return window.map((candidate) => candidate.cardId)
  const startedPart = shuffled(window.slice(0, picked.length), random)
  return [...startedPart, ...window.slice(picked.length)].map((candidate) => candidate.cardId)
}
