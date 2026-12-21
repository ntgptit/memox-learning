import { SRS_LEARNED_POSITION, SRS_LEARNING_POSITIONS, SRS_NEW_POSITION } from '@/features/srs'

export interface BoxMove {
  id: string
  from: number
  to: number
}

export interface BoxMoveSummary {
  up: number
  learned: number
  toFirst: number
  toNew: number
  down: number
  same: number
}

const FIRST_BOX = SRS_LEARNING_POSITIONS[0]

function kindOf(move: BoxMove): keyof BoxMoveSummary {
  if (move.to === move.from) return 'same'
  if (move.to === SRS_LEARNED_POSITION) return 'learned'
  if (move.to > move.from) return 'up'
  if (move.to === SRS_NEW_POSITION) return 'toNew'
  return move.to === FIRST_BOX ? 'toFirst' : 'down'
}

export function summarizeBoxMoves(moves: readonly BoxMove[]): BoxMoveSummary {
  const summary: BoxMoveSummary = { up: 0, learned: 0, toFirst: 0, toNew: 0, down: 0, same: 0 }
  for (const move of moves) summary[kindOf(move)] += 1
  return summary
}

export function ladderColumns(moves: readonly BoxMove[]): number[] {
  const withNew = moves.some((move) => move.from === SRS_NEW_POSITION || move.to === SRS_NEW_POSITION)
  return [...(withNew ? [SRS_NEW_POSITION] : []), ...SRS_LEARNING_POSITIONS, SRS_LEARNED_POSITION]
}
