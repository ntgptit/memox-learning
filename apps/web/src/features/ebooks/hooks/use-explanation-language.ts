import { useCallback, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import type { EbookTranslationLanguage } from '../domain/ebook-models'
import { explanationLanguageIdOf } from '../domain/explanation-language'

const NO_LANGUAGES: readonly EbookTranslationLanguage[] = []

function storageKey(ebookId: string): string {
  return `memox.ebook.lang.${ebookId}`
}

function readPick(ebookId: string): number | null {
  try {
    const parsed = Number(window.localStorage.getItem(storageKey(ebookId)))
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function writePick(ebookId: string, languageId: number): void {
  try {
    window.localStorage.setItem(storageKey(ebookId), String(languageId))
  } catch {
    return
  }
}

export interface ExplanationLanguageChoice {
  selectedLanguageId: number | null
  onSelectLanguage: (languageId: number) => void
}

export function useExplanationLanguage(
  ebookId: string,
  languages: readonly EbookTranslationLanguage[] = NO_LANGUAGES,
): ExplanationLanguageChoice {
  const { locale } = useIntl()
  const [pick, setPick] = useState(() => ({ ebookId, languageId: readPick(ebookId) }))
  const pickedLanguageId = pick.ebookId === ebookId ? pick.languageId : readPick(ebookId)

  const selectedLanguageId = useMemo(
    () => explanationLanguageIdOf(languages, pickedLanguageId, locale),
    [languages, pickedLanguageId, locale],
  )

  const onSelectLanguage = useCallback(
    (languageId: number) => {
      setPick({ ebookId, languageId })
      writePick(ebookId, languageId)
    },
    [ebookId],
  )

  return { selectedLanguageId, onSelectLanguage }
}
