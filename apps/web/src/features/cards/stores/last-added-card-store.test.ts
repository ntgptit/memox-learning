import { beforeEach, describe, expect, it } from 'vitest'

import { LAST_ADDED_MARK_MS, useLastAddedCardStore } from './last-added-card-store'

describe('last added card', () => {
  beforeEach(() => useLastAddedCardStore.setState({ deckId: null, cardId: null, highlight: null }))

  it('hands the card to the deck it was added to, once', () => {
    useLastAddedCardStore.getState().remember('deck-1', 'card-9')
    expect(useLastAddedCardStore.getState().take('deck-1')).toBe('card-9')
    expect(useLastAddedCardStore.getState().take('deck-1')).toBeNull()
  })

  it('keeps it for its own deck: another deck gets nothing and does not clear it', () => {
    useLastAddedCardStore.getState().remember('deck-1', 'card-9')
    expect(useLastAddedCardStore.getState().take('deck-2')).toBeNull()
    expect(useLastAddedCardStore.getState().take('deck-1')).toBe('card-9')
  })

  it('remembers only the last one', () => {
    useLastAddedCardStore.getState().remember('deck-1', 'card-1')
    useLastAddedCardStore.getState().remember('deck-1', 'card-2')
    expect(useLastAddedCardStore.getState().take('deck-1')).toBe('card-2')
  })

  it('keeps the card it handed over marked for its deck until the mark is cleared', () => {
    useLastAddedCardStore.getState().remember('deck-1', 'card-9')
    const before = Date.now()
    useLastAddedCardStore.getState().take('deck-1')
    const mark = useLastAddedCardStore.getState().highlight
    expect(mark).toMatchObject({ deckId: 'deck-1', cardId: 'card-9' })
    expect(mark?.expiresAt).toBeGreaterThanOrEqual(before + LAST_ADDED_MARK_MS)
    useLastAddedCardStore.getState().clearHighlight('card-9')
    expect(useLastAddedCardStore.getState().highlight).toBeNull()
  })

  it('does not end the mark of another card', () => {
    useLastAddedCardStore.getState().remember('deck-1', 'card-9')
    useLastAddedCardStore.getState().take('deck-1')
    useLastAddedCardStore.getState().clearHighlight('card-1')
    expect(useLastAddedCardStore.getState().highlight).toMatchObject({ deckId: 'deck-1', cardId: 'card-9' })
  })
})
