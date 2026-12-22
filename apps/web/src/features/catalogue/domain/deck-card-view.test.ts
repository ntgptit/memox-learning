import { describe, expect, it } from 'vitest'

import type { SrsBoxPosition } from '@/features/srs/domain/box-position'

import { cardLearningStage, deckCardGroup, deckCardNextDue, isDeckCardDue, needsAllDeckCards, parseDeckCardViewSearch, viewDeckCards } from './deck-card-view'

const DAY = 86_400_000
const NOW = new Date('2026-11-11T12:00:00.000Z')

interface Options {
  isExcluded?: boolean
  isUnboxed?: boolean
  answeredDaysAgo?: number
  intervalDays?: number | null
}

function card(text: string, boxPosition: SrsBoxPosition | null, { isExcluded = false, isUnboxed = false, answeredDaysAgo = 0, intervalDays = 1 }: Options = {}) {
  return {
    first: { text },
    boxPosition,
    isExcluded,
    isUnboxed,
    lastAnsweredAt: new Date(NOW.getTime() - answeredDaysAgo * DAY).toISOString(),
    reviewIntervalMs: intervalDays === null ? null : intervalDays * DAY,
  }
}

describe('deckCardGroup', () => {
  it('groups by box as the summary bar does: no box or box 0 new, 1..7 learning (early, then late), 100 learned', () => {
    expect(deckCardGroup(card('a', null))).toBe('new')
    expect(deckCardGroup(card('a', 0))).toBe('new')
    expect(deckCardGroup(card('a', 1))).toBe('earlyLearning')
    expect(deckCardGroup(card('a', 7))).toBe('lateLearning')
    expect(deckCardGroup(card('a', 100))).toBe('learned')
  })

  it('puts an excluded card and one whose box is gone in no group (BUSINESS_RULES §1.2)', () => {
    expect(deckCardGroup(card('a', 100, { isExcluded: true }))).toBeNull()
    expect(deckCardGroup(card('a', null, { isUnboxed: true }))).toBeNull()
  })
})

describe('isDeckCardDue', () => {
  it('is due once a learning card has waited its box interval, the boundary included (BUSINESS_RULES §1.3)', () => {
    expect(isDeckCardDue(card('a', 2, { answeredDaysAgo: 1, intervalDays: 1 }), NOW)).toBe(true)
    expect(isDeckCardDue(card('a', 2, { answeredDaysAgo: 0.5, intervalDays: 1 }), NOW)).toBe(false)
  })

  it('is never due when new, learned, excluded, without a box interval or answered in the future', () => {
    expect(isDeckCardDue(card('a', 0, { answeredDaysAgo: 9 }), NOW)).toBe(false)
    expect(isDeckCardDue(card('a', 100, { answeredDaysAgo: 9 }), NOW)).toBe(false)
    expect(isDeckCardDue(card('a', 2, { answeredDaysAgo: 9, isExcluded: true }), NOW)).toBe(false)
    expect(isDeckCardDue(card('a', 2, { answeredDaysAgo: 9, intervalDays: null }), NOW)).toBe(false)
    expect(isDeckCardDue(card('a', 2, { answeredDaysAgo: -1, intervalDays: 0 }), NOW)).toBe(false)
  })
})

describe('viewDeckCards', () => {
  const cards = [
    card('cherry', 0),
    card('Apple', 2, { answeredDaysAgo: 3 }),
    card('banana', 100),
    card('apricot', 2, { isExcluded: true, answeredDaysAgo: 3 }),
    card('item 10', 0),
    card('item 9', null),
    card('fig', 5, { answeredDaysAgo: 0 }),
  ]
  const view = (options: Partial<Parameters<typeof viewDeckCards>[1]>) =>
    viewDeckCards(cards, { filter: null, sort: 'original', locale: 'en', now: NOW, ...options }).map((c) => c.first.text)

  it('keeps the original order and every card without a filter, excluded ones included', () => {
    expect(view({})).toEqual(['cherry', 'Apple', 'banana', 'apricot', 'item 10', 'item 9', 'fig'])
  })

  it('filters due, new, learned and excluded cards', () => {
    expect(view({ filter: 'due' })).toEqual(['Apple'])
    expect(view({ filter: 'new' })).toEqual(['cherry', 'item 10', 'item 9'])
    expect(view({ filter: 'learned' })).toEqual(['banana'])
    expect(view({ filter: 'excluded' })).toEqual(['apricot'])
  })

  it('reverses for newest first without changing the input', () => {
    expect(view({ filter: 'new', sort: 'newest' })).toEqual(['item 9', 'item 10', 'cherry'])
    expect(cards[0]?.first.text).toBe('cherry')
  })

  it('sorts alphabetically ignoring case, numbers by value', () => {
    expect(view({ sort: 'alphabetical' })).toEqual(['Apple', 'apricot', 'banana', 'cherry', 'fig', 'item 9', 'item 10'])
  })
})

describe('needsAllDeckCards', () => {
  it('reads every card only for a filter or an order other than the original', () => {
    expect(needsAllDeckCards({ filter: null, sort: 'original' })).toBe(false)
    expect(needsAllDeckCards({ filter: 'due', sort: 'original' })).toBe(true)
    expect(needsAllDeckCards({ filter: null, sort: 'alphabetical' })).toBe(true)
  })
})

describe('parseDeckCardViewSearch', () => {
  it('keeps a known filter and order, drops defaults, unknown values and the old stage param', () => {
    expect(parseDeckCardViewSearch({ filter: 'due', sort: 'alphabetical' })).toEqual({ filter: 'due', sort: 'alphabetical' })
    expect(parseDeckCardViewSearch({ filter: 'excluded' })).toEqual({ filter: 'excluded' })
    expect(parseDeckCardViewSearch({ sort: 'original' })).toEqual({})
    expect(parseDeckCardViewSearch({ filter: 'learning', stage: 'new', sort: 'random', other: 1 })).toEqual({})
  })
})

describe('when a card is due (WBS 18.7)', () => {
  const local = new Date(2026, 10, 11, 12, 0, 0)
  const dueAt = (text: string, due: Date, options: Options = {}) => ({ ...card(text, 1, options), lastAnsweredAt: new Date(due.getTime() - DAY).toISOString(), reviewIntervalMs: DAY })

  it('says now for a card already due, today for one later today, tomorrow, and the days after', () => {
    expect(deckCardNextDue(dueAt('a', new Date(2026, 10, 10, 8, 0)), local)).toMatchObject({ kind: 'now' })
    expect(deckCardNextDue(dueAt('a', local), local)).toMatchObject({ kind: 'now' })
    expect(deckCardNextDue(dueAt('a', new Date(2026, 10, 11, 20, 0)), local)).toEqual({ kind: 'today' })
    expect(deckCardNextDue(dueAt('a', new Date(2026, 10, 12, 9, 0)), local)).toEqual({ kind: 'tomorrow' })
    expect(deckCardNextDue(dueAt('a', new Date(2026, 10, 14, 9, 0)), local)).toEqual({ kind: 'days', days: 3 })
  })

  it('counts calendar days, not 24-hour spans: an hour past midnight is already tomorrow', () => {
    const lateEvening = new Date(2026, 10, 11, 23, 30)
    expect(deckCardNextDue(dueAt('a', new Date(2026, 10, 12, 0, 30)), lateEvening)).toEqual({ kind: 'tomorrow' })
    expect(deckCardNextDue(dueAt('a', new Date(2026, 10, 11, 23, 50)), lateEvening)).toEqual({ kind: 'today' })
  })

  it('says nothing for a card that is not in a box to review', () => {
    expect(deckCardNextDue(card('new', 0), local)).toBeNull()
    expect(deckCardNextDue(card('done', 100), local)).toBeNull()
    expect(deckCardNextDue(dueAt('out', new Date(2026, 10, 14), { isExcluded: true }), local)).toBeNull()
    expect(deckCardNextDue(dueAt('lost', new Date(2026, 10, 14), { isUnboxed: true }), local)).toBeNull()
    expect(deckCardNextDue({ ...card('a', 1), reviewIntervalMs: null }, local)).toBeNull()
  })

  it('agrees with isDeckCardDue: "now" is exactly the cards the list marks due', () => {
    for (const due of [new Date(2026, 10, 9), local, new Date(2026, 10, 11, 12, 1), new Date(2026, 10, 13)]) {
      const one = dueAt('a', due)
      expect(deckCardNextDue(one, local)?.kind === 'now').toBe(isDeckCardDue(one, local))
    }
  })
})

describe('the "study first" order (WBS 18.7)', () => {
  const local = new Date(2026, 10, 11, 12, 0, 0)
  const dueAt = (text: string, due: Date, options: Options = {}) => ({ ...card(text, 1, options), lastAnsweredAt: new Date(due.getTime() - DAY).toISOString(), reviewIntervalMs: DAY })

  it('puts the longest overdue first, then what comes due soonest, then new, learned, and the cards not reviewed last', () => {
    const cards = [
      card('learned', 100),
      card('new-1', 0),
      dueAt('later', new Date(2026, 10, 15)),
      dueAt('recent', new Date(2026, 10, 11, 9)),
      card('excluded', 3, { isExcluded: true }),
      dueAt('soon', new Date(2026, 10, 12)),
      card('new-2', null),
      dueAt('overdue', new Date(2026, 10, 5)),
    ]
    const names = viewDeckCards(cards, { filter: null, sort: 'study', locale: 'vi', now: local }).map((item) => item.first.text)
    expect(names).toEqual(['overdue', 'recent', 'soon', 'later', 'new-1', 'new-2', 'learned', 'excluded'])
  })

  it('keeps the order cards were read in among equals, and works with a filter', () => {
    const cards = [card('b', 0), card('a', 0), dueAt('d', new Date(2026, 10, 1))]
    expect(viewDeckCards(cards, { filter: 'new', sort: 'study', locale: 'vi', now: local }).map((item) => item.first.text)).toEqual(['b', 'a'])
  })

  it('is a choice of the URL and needs every card, like any other order', () => {
    expect(parseDeckCardViewSearch({ sort: 'study' })).toEqual({ sort: 'study' })
    expect(needsAllDeckCards({ filter: null, sort: 'study' })).toBe(true)
  })
})

describe('the stage a card chip names', () => {
  it('says "excluded" first, then how far the card is, and nothing for a card not in a box', () => {
    expect(cardLearningStage({ ...card('a', 0), isExcluded: true })).toBe('excluded')
    expect(cardLearningStage(card('a', 0))).toBe('new')
    expect(cardLearningStage(card('a', 1))).toBe('learning')
    expect(cardLearningStage({ ...card('a', 1), isUnboxed: true })).toBeNull()
  })
})
