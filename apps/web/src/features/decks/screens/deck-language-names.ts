import { languagePairName } from '@/features/languages'
import { languageDisplayName } from '@/shared/lib/language-name'

export function deckLanguageNames(catalogue: readonly { id: number; name: string; code?: string }[], deck: { firstLanguageId: number; secondLanguageId: number }, locale: string): { first: string; second: string; pair: string } {
  const languages = catalogue.map((language) => ({ id: Number(language.id), name: language.name, shown: languageDisplayName(language.code, locale, language.name) }))
  const first = Number(deck.firstLanguageId)
  const second = Number(deck.secondLanguageId)
  const nameOf = (id: number) => languages.find((language) => language.id === id)?.name ?? ''
  const shownNames = languages.map((language) => ({ id: language.id, name: language.shown }))
  return { first: nameOf(first), second: nameOf(second), pair: languagePairName(shownNames, first, second) }
}
