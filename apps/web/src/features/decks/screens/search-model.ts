import { cardLearningStage, deckDisplayName, folderDeckIds, languagePairLabel, visibleBranchIds, type CardWithSides } from '@/features/catalogue'

import { cardMasteryPercent } from '../domain/card-mastery'

export const SEARCH_LIMIT = 100
export const DECK_SEARCH_LIMIT = 20

function foldSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export interface SearchRow {
  id: string
  deckId: string
  word: string
  meaning: string
  deckName: string
  lang: string
  masteryPercent: number
}

export interface SearchDeckRow {
  id: string
  name: string
  pairLabel: string
  cardCount: number
  isFolder?: boolean
  illustrationKey: number | null
}

interface DeckRef {
  id: string
  parentId: string | null
  isHidden: boolean
  firstName: string
  secondName: string
  firstLanguageId: number
  secondLanguageId?: number
  illustrationKey?: number | null
  summary?: { cardCount: number }
}

type CharacterClass = 'cjk' | 'letter' | 'digit' | 'other'

function classOf(character: string | undefined): CharacterClass {
  if (character === undefined) return 'other'
  if (/[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(character)) return 'cjk'
  if (/\p{N}/u.test(character)) return 'digit'
  if (/\p{L}/u.test(character)) return 'letter'
  return 'other'
}

function hasWordStart(haystack: string, word: string): boolean {
  const first = classOf(word[0])
  for (let at = haystack.indexOf(word); at !== -1; at = haystack.indexOf(word, at + 1)) {
    if (first === 'cjk' || at === 0) return true
    if (classOf(haystack[at - 1]) !== first) return true
  }
  return false
}

export interface SearchDeckMatches {
  decks: SearchDeckRow[]
  moreDecks: boolean
}

export function searchDecks(
  query: string,
  decks: readonly DeckRef[],
  languages: readonly { id: number; code: string }[],
  allowedDeckIds?: readonly string[],
  deckIdsWithCards: ReadonlySet<string> = new Set(),
): SearchDeckMatches {
  const words = foldSearchText(query)
    .split(' ')
    .filter((word) => word !== '')
  if (words.length === 0) return { decks: [], moreDecks: false }
  const allowed = allowedDeckIds === undefined ? null : new Set(allowedDeckIds)
  const folderIds = folderDeckIds(decks, deckIdsWithCards)
  const codes = new Map(languages.map((language) => [Number(language.id), language.code]))
  const matches: SearchDeckRow[] = []
  let moreDecks = false
  for (const deck of decks) {
    if (deck.isHidden) continue
    if (allowed !== null && !allowed.has(deck.id)) continue
    const name = deckDisplayName(deck)
    const haystack = foldSearchText(name)
    if (!words.every((word) => hasWordStart(haystack, word))) continue
    if (matches.length >= DECK_SEARCH_LIMIT) {
      moreDecks = true
      break
    }
    matches.push({
      id: deck.id,
      name,
      pairLabel: deck.secondLanguageId === undefined ? '' : languagePairLabel(codes, deck.firstLanguageId, deck.secondLanguageId),
      cardCount: deck.summary?.cardCount ?? 0,
      isFolder: folderIds.has(deck.id),
      illustrationKey: deck.illustrationKey ?? null,
    })
  }
  return { decks: matches, moreDecks }
}

export function searchRows(cards: readonly CardWithSides[], decks: readonly DeckRef[], languages: readonly { id: number; code: string }[]): SearchRow[] {
  const deckOf = new Map(decks.map((deck) => [deck.id, deck]))
  const codeOf = new Map(languages.map((language) => [Number(language.id), language.code]))
  return cards.slice(0, SEARCH_LIMIT).map((card) => {
    const deck = deckOf.get(card.deckId)
    return {
      id: card.id,
      deckId: card.deckId,
      word: card.first.text,
      meaning: card.second.text,
      deckName: deck === undefined ? '' : deckDisplayName(deck),
      lang: deck === undefined ? '' : (codeOf.get(deck.firstLanguageId) ?? ''),
      masteryPercent: cardMasteryPercent(cardLearningStage(card), card.boxPosition ?? 0),
    }
  })
}

export interface SearchScope {
  available: boolean
  inDeck: boolean
  deckIds: string[] | undefined
}

export function searchScope(deckId: string | undefined, scope: 'all' | undefined, decks: readonly DeckRef[]): SearchScope {
  if (deckId === undefined || !decks.some((deck) => deck.id === deckId)) return { available: false, inDeck: false, deckIds: undefined }
  if (scope === 'all') return { available: true, inDeck: false, deckIds: undefined }
  return { available: true, inDeck: true, deckIds: visibleBranchIds(deckId, decks) }
}
