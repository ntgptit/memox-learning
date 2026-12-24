import { isSameLanguage } from '@/shared/lib/language-code'

import type { EbookTranslationLanguage } from './ebook-models'

type ExplanationLanguage = Pick<EbookTranslationLanguage, 'languageId' | 'code'>

export function explanationLanguageIdOf(
  languages: readonly ExplanationLanguage[],
  pickedLanguageId: number | null,
  uiLocale: string,
): number | null {
  const picked = languages.find((language) => language.languageId === pickedLanguageId)
  const matching = languages.find((language) => isSameLanguage(language.code, uiLocale))
  return (picked ?? matching ?? languages[0])?.languageId ?? null
}
