import { CURRENT_EBOOK_SCHEMA_VERSION } from '@memox/ebook-templates/schema'

import type { AdminChapterStudioData } from './ebook-admin-models'

export function skeletonDocument(templateKey: string): string {
  return JSON.stringify(
    {
      schemaVersion: CURRENT_EBOOK_SCHEMA_VERSION,
      templateKey,
      direction: 'ltr',
      pages: [{ pageId: 'u1-p01', pageOrder: 1, pageLabel: '1', side: 'right', pageKind: 'chapter-opener', blocks: [] }],
    },
    null,
    2,
  )
}

export function initialTranslationTexts(studio: AdminChapterStudioData): Record<string, string> {
  const result: Record<string, string> = {}
  const langCodeById = new Map<number, string>(studio.languages.map((lang) => [lang.id, lang.code ?? String(lang.id)]))
  for (const configured of studio.translations) {
    result[langCodeById.get(configured.languageId) ?? String(configured.languageId)] = '{}'
  }
  if (studio.draft !== null) {
    const draftByCode: Record<string, Record<string, string>> = {}
    for (const [key, map] of Object.entries(studio.draft.draftTranslationsJson)) {
      const code = /^[0-9]+$/.test(key) ? (langCodeById.get(Number(key)) ?? key) : key
      const merged = { ...draftByCode[code] }
      for (const [entryKey, text] of Object.entries(map)) {
        if (text.trim() !== '' || merged[entryKey] === undefined) merged[entryKey] = text
      }
      draftByCode[code] = merged
    }
    for (const [code, map] of Object.entries(draftByCode)) result[code] = JSON.stringify(map, null, 2)
  } else {
    for (const [langId, map] of Object.entries(studio.publishedTranslationsByLangId)) {
      result[langCodeById.get(Number(langId)) ?? langId] = JSON.stringify(map, null, 2)
    }
  }
  if (Object.keys(result).length === 0) result.vi = '{}'
  return result
}
