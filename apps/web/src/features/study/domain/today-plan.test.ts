import { describe, expect, it } from 'vitest'

import { todayPlan, type TodayDeck } from './today-plan'

const deck = (id: string, dueCount: number, newCount: number, pair: [number, number] = [1, 2]): TodayDeck => ({ id, name: id, firstLanguageId: pair[0], secondLanguageId: pair[1], dueCount, newCount })

describe('todayPlan', () => {
  it('lists the decks due and the decks with new cards apart (a deck with both is in both), with the totals', () => {
    const plan = todayPlan([deck('a', 6, 2), deck('b', 3, 0), deck('c', 0, 10), deck('d', 0, 0)])
    expect(plan.due.map((item) => item.id)).toEqual(['a', 'b'])
    expect(plan.fresh.map((item) => item.id)).toEqual(['c', 'a'])
    expect([plan.dueTotal, plan.newTotal]).toEqual([9, 12])
  })

  it('puts the deck with the most cards first in each list, and keeps the deck list\'s order between decks that tie', () => {
    const plan = todayPlan([deck('a', 2, 3), deck('b', 6, 2), deck('c', 3, 10), deck('d', 3, 0)])
    expect(plan.due.map((item) => item.id)).toEqual(['b', 'c', 'd', 'a'])
    expect(plan.fresh.map((item) => item.id)).toEqual(['c', 'a', 'b'])
  })

  it('has nothing to do for no deck, or decks with nothing due and nothing new', () => {
    expect(todayPlan([])).toMatchObject({ due: [], fresh: [], dueTotal: 0, newTotal: 0, review: null, learn: null })
    expect(todayPlan([deck('a', 0, 0)])).toMatchObject({ review: null, learn: null })
  })

  it('reviews and learns every listed deck at once when they share a language pair', () => {
    const plan = todayPlan([deck('a', 6, 2), deck('b', 3, 0), deck('c', 0, 10)])
    expect(plan.review).toEqual({ firstLanguageId: 1, secondLanguageId: 2, count: 9, isAll: true })
    expect(plan.learn).toEqual({ firstLanguageId: 1, secondLanguageId: 2, count: 12, isAll: true })
  })

  it('never mixes pairs in one session: with two pairs the button is the pair with most cards, and says it is not all', () => {
    const plan = todayPlan([deck('a', 2, 5, [1, 2]), deck('b', 7, 0, [3, 2]), deck('c', 1, 9, [3, 2])])
    expect(plan.review).toEqual({ firstLanguageId: 3, secondLanguageId: 2, count: 8, isAll: false })
    expect(plan.learn).toEqual({ firstLanguageId: 3, secondLanguageId: 2, count: 9, isAll: false })
  })

  it('takes the pair listed first on a tie, and a pair with nothing due is not counted for review', () => {
    const plan = todayPlan([deck('a', 4, 0, [1, 2]), deck('b', 4, 0, [3, 2]), deck('c', 0, 6, [5, 2])])
    expect(plan.review).toMatchObject({ firstLanguageId: 1, secondLanguageId: 2, count: 4, isAll: false })
    expect(plan.learn).toMatchObject({ firstLanguageId: 5, secondLanguageId: 2, count: 6, isAll: true })
  })
})
