import { SRS_LATE_LEARNING_FROM, SRS_LEARNED_POSITION, SRS_MAX_LEARNING_POSITION, SRS_NEW_POSITION, isSrsBoxPosition, type SrsBoxPosition } from './box-position'

export type SrsMaturityTier = 'new' | 'early' | 'late' | 'mastered'

export type SrsBoxIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export type SrsBoxTokenKey = `srs-box-${SrsBoxIndex}`

export interface SrsBoxMaturity {
  position: SrsBoxPosition
  index: SrsBoxIndex
  tier: SrsMaturityTier
  tokenKey: SrsBoxTokenKey
  progressPercent: number
}

export const SRS_BOX_COUNT = 9

const MASTERED_INDEX: SrsBoxIndex = 8

export const SRS_BOX_POSITIONS: readonly SrsBoxPosition[] = [SRS_NEW_POSITION, 1, 2, 3, 4, 5, 6, 7, SRS_LEARNED_POSITION]

function indexOf(position: SrsBoxPosition): SrsBoxIndex {
  if (position === SRS_LEARNED_POSITION) return MASTERED_INDEX
  return position as SrsBoxIndex
}

function tierOf(position: SrsBoxPosition): SrsMaturityTier {
  if (position === SRS_NEW_POSITION) return 'new'
  if (position === SRS_LEARNED_POSITION) return 'mastered'
  return position >= SRS_LATE_LEARNING_FROM && position <= SRS_MAX_LEARNING_POSITION ? 'late' : 'early'
}

export function srsBoxMaturity(position: SrsBoxPosition): SrsBoxMaturity {
  const index = indexOf(position)
  return { position, index, tier: tierOf(position), tokenKey: `srs-box-${index}`, progressPercent: Math.round((index / MASTERED_INDEX) * 100) }
}

export function srsBoxMaturityOf(value: number): SrsBoxMaturity | null {
  return isSrsBoxPosition(value) ? srsBoxMaturity(value) : null
}

export function srsBoxDistribution(positions: Iterable<number>): number[] {
  const counts = Array.from({ length: SRS_BOX_COUNT }, () => 0)
  for (const position of positions) {
    const maturity = srsBoxMaturityOf(position)
    if (maturity !== null) counts[maturity.index] = (counts[maturity.index] ?? 0) + 1
  }
  return counts
}
