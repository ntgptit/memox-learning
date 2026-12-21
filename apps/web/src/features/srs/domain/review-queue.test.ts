import { describe, expect, it } from 'vitest'

import { isRepeatOrder, orderReviewQueue } from './review-queue'

const cards = [
  { cardId: 'a3', boxPosition: 3 as const },
  { cardId: 'b1', boxPosition: 1 as const },
  { cardId: 'c3', boxPosition: 3 as const },
  { cardId: 'd7', boxPosition: 7 as const },
  { cardId: 'e1', boxPosition: 1 as const },
]

describe('orderReviewQueue', () => {
  it('groups by box, lowest first, keeping the given order inside a box', () => {
    expect(orderReviewQueue(cards, { order: 'ascending', shuffle: false })).toEqual(['b1', 'e1', 'a3', 'c3', 'd7'])
  })

  it('can put the highest boxes first', () => {
    expect(orderReviewQueue(cards, { order: 'descending', shuffle: false })).toEqual(['d7', 'a3', 'c3', 'b1', 'e1'])
  })

  it('shuffles only inside each box', () => {
    const queue = orderReviewQueue(cards, { order: 'ascending', shuffle: true, random: () => 0 })
    expect(new Set(queue.slice(0, 2))).toEqual(new Set(['b1', 'e1']))
    expect(new Set(queue.slice(2, 4))).toEqual(new Set(['a3', 'c3']))
    expect(queue[4]).toBe('d7')
  })

  it('validates the stored preference', () => {
    expect(isRepeatOrder('descending')).toBe(true)
    expect(isRepeatOrder('random')).toBe(false)
  })
})
