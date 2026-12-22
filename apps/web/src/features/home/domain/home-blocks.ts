export interface HomeStudyingDeck {
  id: string
  name: string
  pair: string
  termLang: string
  illustrationKey: number | null
  cardCount: number
  isFolder?: boolean
  progressPercent: number
  learnedPercent: number
  inProgressPercent: number
  dueCount: number
  newCount: number
}

export const STUDYING_DECK_LIMIT = 6

export function studyingDecks(decks: readonly HomeStudyingDeck[], limit: number = STUDYING_DECK_LIMIT): HomeStudyingDeck[] {
  return decks
    .filter((deck) => deck.cardCount > 0)
    .map((deck, index) => ({ deck, index }))
    .sort((a, b) => b.deck.dueCount - a.deck.dueCount || b.deck.progressPercent - a.deck.progressPercent || a.index - b.index)
    .slice(0, limit)
    .map(({ deck }) => deck)
}

export interface HomeCuratedDeck {
  id: string
  name: string
  nameLang: string
  detail: string | null
  cardCount: number
}

export interface CuratedSource {
  id: string
  firstLanguageId: number
  secondLanguageId: number
  firstName: string
  secondName: string
  description: string
  cardCount: number
}

export const CURATED_DECK_LIMIT = 3

export function curatedPreview(library: readonly CuratedSource[], langOf: (languageId: number) => string, limit: number = CURATED_DECK_LIMIT): HomeCuratedDeck[] {
  return library.slice(0, limit).map((deck) => {
    const hasFirst = deck.firstName.trim() !== ''
    const other = hasFirst ? deck.secondName.trim() : ''
    const detail = other !== '' ? other : deck.description.trim()
    return {
      id: deck.id,
      name: hasFirst ? deck.firstName : deck.secondName,
      nameLang: langOf(hasFirst ? deck.firstLanguageId : deck.secondLanguageId),
      detail: detail === '' ? null : detail,
      cardCount: deck.cardCount,
    }
  })
}

export type HomeCuratedState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; decks: HomeCuratedDeck[] }

export type HomeCuratedRead = { status: 'loading' } | { status: 'error' } | { status: 'ready'; library: readonly CuratedSource[] }
