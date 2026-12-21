import { create } from 'zustand'

interface LastAddedCardState {
  deckId: string | null
  cardId: string | null
  highlight: { deckId: string; cardId: string; expiresAt: number } | null
  remember: (deckId: string, cardId: string) => void
  take: (deckId: string) => string | null
  clearHighlight: (cardId: string) => void
}

export const LAST_ADDED_MARK_MS = 2500

export const useLastAddedCardStore = create<LastAddedCardState>((set, get) => ({
  deckId: null,
  cardId: null,
  highlight: null,
  remember: (deckId, cardId) => set({ deckId, cardId }),
  take: (deckId) => {
    const { deckId: rememberedDeck, cardId } = get()
    if (cardId === null || rememberedDeck !== deckId) return null
    set({ deckId: null, cardId: null, highlight: { deckId, cardId, expiresAt: Date.now() + LAST_ADDED_MARK_MS } })
    return cardId
  },
  clearHighlight: (cardId) => {
    if (get().highlight?.cardId === cardId) set({ highlight: null })
  },
}))
