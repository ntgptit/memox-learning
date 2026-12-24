import { isSameLanguage } from '@/shared/lib/language-code'

export interface TranslationLanguage {
  id: number
  code: string
}

export type ReadingLanguage = { status: 'pending' } | { status: 'ready'; id: number | null }

export function readingLanguageOf(languages: readonly TranslationLanguage[], uiLocale: string): TranslationLanguage | null {
  return languages.find((language) => isSameLanguage(language.code, uiLocale)) ?? languages[0] ?? null
}

export function removedLanguageIds(saved: readonly number[], draft: readonly number[]): number[] {
  return saved.filter((id) => !draft.includes(id))
}

export interface EditorLanguage extends TranslationLanguage {
  name: string
}
