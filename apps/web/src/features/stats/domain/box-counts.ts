import { isSrsBoxPosition, SRS_BOX_POSITIONS, SRS_NEW_POSITION, type SrsBoxPosition } from '@/features/srs'

export const BOX_COUNT_ROWS: readonly SrsBoxPosition[] = SRS_BOX_POSITIONS.toReversed()

export interface BoxCounts {
  total: number
  byBox: Record<SrsBoxPosition, number>
}

export function boxCounts(rows: readonly { position: number; cards: number }[]): BoxCounts {
  const byBox: Record<SrsBoxPosition, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 100: 0 }
  let total = 0
  for (const row of rows) {
    byBox[isSrsBoxPosition(row.position) ? row.position : SRS_NEW_POSITION] += row.cards
    total += row.cards
  }
  return { total, byBox }
}
