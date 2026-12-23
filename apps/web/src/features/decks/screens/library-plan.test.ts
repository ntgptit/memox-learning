import { describe, expect, it } from 'vitest'

import type { PairPlan } from '../domain/deck-list-model'

import { libraryPlan } from './library-plan'

const stages = { learned: 0, late: 0, early: 0, fresh: 0 }
function plan(key: string, overrides: Partial<PairPlan> = {}): PairPlan {
  return { key, label: key.toUpperCase(), firstLanguageId: 1, secondLanguageId: 2, dueCount: 0, newCount: 0, hasOpenRootSession: false, dueDecks: [], leadDeck: null, stages, ...overrides }
}

describe('libraryPlan', () => {
  it('takes the stage card from the pair it will open, and from any pair with cards when nothing waits', () => {
    const ko = { id: 'k', name: 'Món ăn', termLang: 'ko' }
    const en = { id: 'e', name: 'Business', termLang: 'en' }
    expect(libraryPlan([plan('ko-vi', { dueCount: 6, leadDeck: ko }), plan('en-vi', { dueCount: 8, leadDeck: en })], null).leadDeck).toEqual(en)
    expect(libraryPlan([plan('ko-vi', { dueCount: 6, leadDeck: ko }), plan('en-vi', { dueCount: 8, leadDeck: en })], 'ko-vi').leadDeck).toEqual(ko)
    expect(libraryPlan([plan('ko-vi'), plan('en-vi', { leadDeck: en })], null).leadDeck).toEqual(en)
    expect(libraryPlan([plan('ko-vi')], null).leadDeck).toBeNull()
  })

  it('adds the due and new cards of every pair and reviews first (ST-C-DECK-LIST-TODAY)', () => {
    const result = libraryPlan([plan('ko-vi', { dueCount: 6, newCount: 10 }), plan('en-vi', { dueCount: 8, newCount: 65 })], null)
    expect(result).toMatchObject({ dueCount: 14, newCount: 75, step: 'review' })
    expect(result.targets.map((target) => [target.key, target.count])).toEqual([
      ['en-vi', 8],
      ['ko-vi', 6],
    ])
  })

  it('keeps to the chosen pair (ACT-C-DECK-LIST-FILTER-PAIR)', () => {
    const result = libraryPlan([plan('ko-vi', { dueCount: 6 }), plan('en-vi', { dueCount: 8 })], 'ko-vi')
    expect(result).toMatchObject({ dueCount: 6, step: 'review' })
    expect(result.targets.map((target) => target.key)).toEqual(['ko-vi'])
  })

  it('resumes an unfinished root session before new cards, when nothing is due', () => {
    const result = libraryPlan([plan('ko-vi', { newCount: 4, hasOpenRootSession: true }), plan('en-vi', { newCount: 9 })], null)
    expect(result.step).toBe('resume')
    expect(result.targets.map((target) => target.key)).toEqual(['ko-vi'])
  })

  it('learns new cards when nothing is due, the pair with most new cards first', () => {
    const result = libraryPlan([plan('ko-vi', { newCount: 4 }), plan('en-vi', { newCount: 9 })], null)
    expect(result.step).toBe('learn')
    expect(result.targets.map((target) => [target.key, target.count])).toEqual([
      ['en-vi', 9],
      ['ko-vi', 4],
    ])
  })

  it('has no step when nothing waits (ST-C-DECK-LIST-NOTHING-TODAY)', () => {
    expect(libraryPlan([plan('ko-vi')], null)).toMatchObject({ dueCount: 0, newCount: 0, step: null, targets: [] })
  })
})
