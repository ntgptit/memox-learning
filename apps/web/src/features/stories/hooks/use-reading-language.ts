import { useIntl } from 'react-intl'

import { readingLanguageOf, type ReadingLanguage, type TranslationLanguage } from '../domain/story-languages'

export interface ReadingChoice {
  language: ReadingLanguage
  reading: TranslationLanguage | null
}

export function useReadingLanguage(languages: readonly TranslationLanguage[] | null): ReadingChoice {
  const { locale } = useIntl()
  if (languages === null) return { language: { status: 'pending' }, reading: null }
  const reading = readingLanguageOf(languages, locale)
  return { language: { status: 'ready', id: reading?.id ?? null }, reading }
}
