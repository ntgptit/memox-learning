export interface TranslationLanguage {
  id: number
  code: string
}

export type ReadingLanguage = { status: 'pending' } | { status: 'ready'; id: number | null }

function primarySubtag(code: string): string {
  return code.split('-')[0]?.toLowerCase() ?? ''
}

export function readingLanguageOf(languages: readonly TranslationLanguage[], uiLocale: string): TranslationLanguage | null {
  const wanted = primarySubtag(uiLocale)
  return languages.find((language) => primarySubtag(language.code) === wanted) ?? languages[0] ?? null
}

export function removedLanguageIds(saved: readonly number[], draft: readonly number[]): number[] {
  return saved.filter((id) => !draft.includes(id))
}

export interface EditorLanguage extends TranslationLanguage {
  name: string
}
