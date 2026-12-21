import { languagePairLabel } from '@/features/catalogue'
import type { DeckPreview, LibraryDeck } from '@/features/curated'

export interface CuratedTile {
  id: string
  word: string
  wordLang: string
  title: string
  pair: string
  cardCount: number
  added: boolean
  newer: boolean
}

type Named = Pick<LibraryDeck, 'firstLanguageId' | 'secondLanguageId' | 'firstName' | 'secondName'>

function names(deck: Named, codes: ReadonlyMap<number, string>) {
  const hasFirst = deck.firstName.trim() !== ''
  const hasSecond = deck.secondName.trim() !== ''
  return {
    word: hasFirst ? deck.firstName : deck.secondName,
    wordLang: codes.get(hasFirst ? deck.firstLanguageId : deck.secondLanguageId) ?? '',
    other: hasSecond ? deck.secondName : deck.firstName,
    pair: languagePairLabel(codes, deck.firstLanguageId, deck.secondLanguageId),
  }
}

export function libraryTags(library: readonly LibraryDeck[]): string[] {
  return [...new Set(library.flatMap((deck) => deck.tags.map((tag) => tag.name)))]
}

export function libraryTiles(library: readonly LibraryDeck[], codes: ReadonlyMap<number, string>, tag: string | null): CuratedTile[] {
  return library
    .filter((deck) => tag === null || deck.tags.some((item) => item.name === tag))
    .map((deck) => {
      const named = names(deck, codes)
      return {
        id: deck.id,
        word: named.word,
        wordLang: named.wordLang,
        title: named.other,
        pair: named.pair,
        cardCount: deck.cardCount,
        added: deck.myCopies > 0,
        newer: deck.myCopies > 0 && (deck.myLatestVersion ?? 0) < deck.version,
      }
    })
}

export interface CuratedPreviewModel {
  id: string
  word: string
  wordLang: string
  title: string
  subtitle: string
  pair: string
  cardCount: number
  sourceName: string
  version: number
  tags: string[]
  copies: number
  olderCopy: boolean
  cards: { word: string; meaning: string }[]
  meaningLang: string
}

export function previewModel(preview: DeckPreview, entry: LibraryDeck | undefined, codes: ReadonlyMap<number, string>): CuratedPreviewModel {
  const named = names(preview, codes)
  const copies = entry?.myCopies ?? 0
  return {
    id: preview.id,
    word: named.word,
    wordLang: named.wordLang,
    title: named.word,
    subtitle: named.other,
    pair: named.pair,
    cardCount: preview.cardCount,
    sourceName: preview.sourceName,
    version: preview.version,
    tags: (entry?.tags ?? []).map((tag) => tag.name),
    copies,
    olderCopy: copies > 0 && (entry?.myLatestVersion ?? 0) < preview.version,
    cards: preview.cards.map((card) => ({ word: card.firstText, meaning: card.secondText })),
    meaningLang: codes.get(preview.secondLanguageId) ?? '',
  }
}
