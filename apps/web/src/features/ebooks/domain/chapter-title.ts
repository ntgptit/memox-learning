import type { EbookChapterSummary, EbookTranslationLanguage } from './ebook-models'

const NO_TITLES: Readonly<Record<string, string>> = {}

export function parseTitleTranslations(value: unknown): Readonly<Record<string, string>> {
  const parsed = typeof value === 'string' ? parseJson(value) : value
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return NO_TITLES
  const titles = Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== '')
  return titles.length === 0 ? NO_TITLES : Object.fromEntries(titles)
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function chapterInLanguage(chapter: EbookChapterSummary, languageCode: string | undefined): EbookChapterSummary {
  const translated = languageCode === undefined ? undefined : chapter.titleTranslations?.[languageCode]
  return translated === undefined ? chapter : { ...chapter, title: translated, titleLang: languageCode }
}

interface BookChapters {
  chapters: EbookChapterSummary[]
  translationLanguages: readonly EbookTranslationLanguage[]
}

export function withChapterTitlesIn<T extends BookChapters>(book: T, languageId: number | null): T {
  const code = book.translationLanguages.find((language) => language.languageId === languageId)?.code
  return { ...book, chapters: book.chapters.map((chapter) => chapterInLanguage(chapter, code)) }
}
