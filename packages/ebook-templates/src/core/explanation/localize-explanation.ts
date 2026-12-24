import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { mapPrintedTexts, type EbookChapterDocument, type EbookPageModel } from '../schema/index.ts'

export interface ExplanationInput {
  /** Texts of the language the reader picked. */
  readonly translations: EbookRuntimeHost['translations']
  /** Texts of every language of the book, by language code. */
  readonly sourceTranslations?: EbookRuntimeHost['sourceTranslations']
  /** Code of the language the reader picked. */
  readonly language?: string
}

export interface LocalizedExplanation {
  readonly document: EbookChapterDocument
  readonly translations: EbookRuntimeHost['translations']
  readonly sourceTranslations?: EbookRuntimeHost['sourceTranslations']
  /** Language each explanation is drawn in, by key; missing for a chapter that does not mark its explanations. */
  readonly languages?: ReadonlyMap<string, string>
}

const isWritten = (text: string | undefined): text is string => text !== undefined && text.trim().length > 0

type Texts = EbookRuntimeHost['translations']

function withoutKeys(texts: Texts | undefined, keys: ReadonlySet<string>): Texts {
  return Object.fromEntries(Object.entries(texts ?? {}).filter(([key]) => !keys.has(key)))
}

/**
 * Puts the explanations of a chapter in the language the reader picked, by key and before anything is drawn.
 *
 * A printed explanation is replaced in the document and loses its translation, so no kit can draw it twice.
 * A text the book leaves empty stays empty: its words go in as the one translation, which every kit already draws in place.
 */
export function localizeExplanation(document: EbookChapterDocument, input: ExplanationInput): LocalizedExplanation {
  const { translations, sourceTranslations, language } = input
  const { explanation } = document
  if (explanation === undefined) return { document, translations, sourceTranslations }

  const marked = new Set(explanation.keys)
  const languages = new Map<string, string>()
  const emptyTexts: Record<string, string> = {}
  const picksPrinted = language === undefined || language === explanation.language

  const visit = (key: string, printed: string | undefined): string | undefined => {
    if (!marked.has(key)) return undefined
    if (isWritten(printed)) {
      const translated = picksPrinted ? undefined : translations[key]
      languages.set(key, isWritten(translated) ? language! : explanation.language)
      return isWritten(translated) ? translated : undefined
    }
    const own = translations[key]
    const text = isWritten(own) ? own : sourceTranslations?.[explanation.language]?.[key]
    if (!isWritten(text)) return undefined
    languages.set(key, isWritten(own) && language !== undefined ? language : explanation.language)
    emptyTexts[key] = text
    return undefined
  }

  const pages = document.pages.map((page): EbookPageModel => {
    let changed = false
    const blocks = page.blocks.map((block) => {
      const next = mapPrintedTexts(block, visit)
      if (next !== block) changed = true
      return next
    })
    return changed ? { ...page, blocks } : page
  })

  return {
    document: { ...document, pages },
    translations: { ...withoutKeys(translations, marked), ...emptyTexts },
    sourceTranslations:
      sourceTranslations === undefined
        ? undefined
        : Object.fromEntries(Object.entries(sourceTranslations).map(([code, texts]) => [code, withoutKeys(texts, marked)])),
    languages,
  }
}
