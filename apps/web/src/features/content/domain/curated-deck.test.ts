import { describe, expect, it } from 'vitest'

import { BLANK_CARD, canTakeStep, cardProblems, deckProblems, deckTitle, statusSteps } from './curated-deck'

describe('status steps', () => {
  it('follows draft -> review -> published -> archived, with ways back', () => {
    expect(statusSteps('draft').map((step) => step.to)).toEqual(['review'])
    expect(statusSteps('review').map((step) => step.to)).toEqual(['published', 'draft'])
    expect(statusSteps('published').map((step) => step.to)).toEqual(['archived', 'draft'])
    expect(statusSteps('archived').map((step) => step.to)).toEqual(['draft'])
  })

  it('lets an editor ask for review but not publish', () => {
    const [toReview] = statusSteps('draft')
    const [toPublished] = statusSteps('review')
    expect(canTakeStep(toReview!, false)).toBe(true)
    expect(canTakeStep(toPublished!, false)).toBe(false)
    expect(canTakeStep(toPublished!, true)).toBe(true)
  })
})

describe('deck and card problems', () => {
  const deck = { id: null, firstLanguageId: 1, secondLanguageId: 2, firstName: 'Greetings', secondName: '', description: '', sourceId: 's1', tagIds: [] as string[], parentId: null }

  it('accepts a named deck with a source and two languages', () => {
    expect(deckProblems(deck)).toEqual([])
    expect(deckTitle({ firstName: '', secondName: 'Chào hỏi' })).toBe('Chào hỏi')
    expect(deckTitle({ firstName: 'Greetings', secondName: 'Chào hỏi' })).toBe('Greetings')
  })

  it('flags no name, no source and a same-language pair', () => {
    expect(deckProblems({ ...deck, firstName: ' ', sourceId: '', secondLanguageId: 1 })).toEqual(['name', 'source', 'languages'])
  })

  it('needs text on both sides of a card', () => {
    expect(cardProblems(BLANK_CARD)).toEqual(['firstText', 'secondText'])
    expect(cardProblems({ ...BLANK_CARD, firstText: 'hello', secondText: ' ' })).toEqual(['secondText'])
    expect(cardProblems({ ...BLANK_CARD, firstText: 'hello', secondText: 'xin chào' })).toEqual([])
  })
})
