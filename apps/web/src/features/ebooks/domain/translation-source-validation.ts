import { extractSourceTranslationKeys, type EbookChapterDocument } from '@memox/ebook-templates/schema'

export interface TranslationSourceGap {
  lang: string
  keys: string[]
}

export function findTranslationSourceGaps(
  doc: EbookChapterDocument,
  translations: Readonly<Record<string, Readonly<Record<string, string>>>>,
): TranslationSourceGap[] {
  const missingByLang = new Map<string, string[]>()
  for (const { key, languageCode } of extractSourceTranslationKeys(doc)) {
    const text = translations[languageCode]?.[key]
    if (text !== undefined && text.trim() !== '') continue
    const keys = missingByLang.get(languageCode) ?? []
    keys.push(key)
    missingByLang.set(languageCode, keys)
  }
  return [...missingByLang.entries()]
    .map(([lang, keys]) => ({ lang, keys: [...keys].sort() }))
    .sort((a, b) => a.lang.localeCompare(b.lang))
}

export interface TranslationSourceFindings {
  missing: TranslationSourceGap[]
  hiddenLanguages: string[]
  misplaced: TranslationSourceGap[]
}

export function normaliseLanguageKeys(
  translations: Readonly<Record<string, Readonly<Record<string, string>>>>,
  languageCodeByKey: Readonly<Record<string, string>>,
): Record<string, Readonly<Record<string, string>>> {
  const result: Record<string, Readonly<Record<string, string>>> = {}
  for (const [key, map] of Object.entries(translations)) {
    const code = languageCodeByKey[key] ?? key
    const merged: Record<string, string> = { ...result[code] }
    for (const [entryKey, text] of Object.entries(map)) {
      if (text.trim() !== '' || merged[entryKey] === undefined) merged[entryKey] = text
    }
    result[code] = merged
  }
  return result
}

export function findTranslationSourceFindings(
  doc: EbookChapterDocument,
  translations: Readonly<Record<string, Readonly<Record<string, string>>>>,
  visibleLanguageCodes: ReadonlySet<string> | undefined,
): TranslationSourceFindings {
  const sources = extractSourceTranslationKeys(doc)
  const languageOfKey = new Map(sources.map((source) => [source.key, source.languageCode]))
  const hiddenLanguages =
    visibleLanguageCodes === undefined
      ? []
      : [...new Set(sources.map((source) => source.languageCode))].filter((code) => !visibleLanguageCodes.has(code)).sort()
  const misplaced: TranslationSourceGap[] = []
  for (const [lang, map] of Object.entries(translations)) {
    const keys = Object.keys(map).filter((key) => {
      const owner = languageOfKey.get(key)
      return key.startsWith('translationSource:') && owner !== undefined && owner !== lang
    })
    if (keys.length > 0) misplaced.push({ lang, keys: keys.sort() })
  }
  misplaced.sort((a, b) => a.lang.localeCompare(b.lang))
  return { missing: findTranslationSourceGaps(doc, translations), hiddenLanguages, misplaced }
}

export function studioLanguageContext(studio: {
  translations: ReadonlyArray<{ languageId: number; status: string }>
  languages: ReadonlyArray<{ id: number; code?: string | null }>
}): { visibleLanguageCodes: ReadonlySet<string>; languageCodeByKey: Readonly<Record<string, string>> } {
  const languageCodeByKey: Record<string, string> = {}
  for (const lang of studio.languages) {
    if (lang.code) languageCodeByKey[String(lang.id)] = lang.code
  }
  const visibleLanguageCodes = new Set(
    studio.translations
      .filter((row) => row.status === 'published')
      .map((row) => languageCodeByKey[String(row.languageId)] ?? String(row.languageId)),
  )
  return { visibleLanguageCodes, languageCodeByKey }
}

export function translationsByLanguageCode(
  byLanguageId: Readonly<Record<number, Readonly<Record<string, string>>>>,
  languages: ReadonlyArray<{ id: number; code?: string | null }>,
): Record<string, Readonly<Record<string, string>>> {
  const codeById = new Map(languages.map((lang) => [lang.id, lang.code ?? String(lang.id)]))
  const result: Record<string, Readonly<Record<string, string>>> = {}
  for (const [languageId, map] of Object.entries(byLanguageId)) {
    result[codeById.get(Number(languageId)) ?? languageId] = map
  }
  return result
}

export type TranslationSourceRefusal = 'translation_source_language' | 'translation_source_missing'

export function translationSourceRefusal(error: unknown): TranslationSourceRefusal | null {
  if (error === null || typeof error !== 'object') return null
  const { code, hint } = error as { code?: unknown; hint?: unknown }
  if (code !== '23514') return null
  return hint === 'translation_source_language' || hint === 'translation_source_missing' ? hint : null
}
