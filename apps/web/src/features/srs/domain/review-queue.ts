import { shuffled } from '@/shared/lib/shuffle'

import type { SrsBoxPosition } from './box-position'

export type RepeatOrder = 'ascending' | 'descending'
export const DEFAULT_REPEAT_ORDER: RepeatOrder = 'ascending'

export function isRepeatOrder(value: unknown): value is RepeatOrder {
  return value === 'ascending' || value === 'descending'
}

export interface QueuedCard {
  cardId: string
  boxPosition: SrsBoxPosition
}

export function orderReviewQueue(
  cards: readonly QueuedCard[],
  options: { order: RepeatOrder; shuffle: boolean; random?: () => number },
): string[] {
  const byBox = new Map<number, QueuedCard[]>()
  for (const card of cards) byBox.set(card.boxPosition, [...(byBox.get(card.boxPosition) ?? []), card])
  const boxes = [...byBox.keys()].sort((a, b) => (options.order === 'ascending' ? a - b : b - a))
  return boxes.flatMap((box) => {
    const group = byBox.get(box) ?? []
    return (options.shuffle ? shuffled(group, options.random) : group).map((card) => card.cardId)
  })
}
