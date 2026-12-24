/** A printed text and its translation, for the places that draw one under the other. */
export interface BilingualParts {
  readonly source?: string
  readonly translated?: string
  /** Language of `source` when it explains the lesson. */
  readonly explanationLang?: string
}

export interface PrintedLangAttrs {
  readonly lang?: string
  readonly 'data-explanation'?: ''
}

/** Attributes of a printed text that explains the lesson. `data-explanation` keeps the styles of a translation line off it. */
export function explanationLangAttrs(lang: string | undefined): PrintedLangAttrs {
  return lang === undefined ? {} : { lang, 'data-explanation': '' }
}

/**
 * Attributes of a printed text that a kit has always styled as a foreign text when it holds no Hangul.
 * The language comes from the chapter; only a chapter that does not mark its explanations still needs the guess "English".
 */
export function printedLangAttrs(text: string, explanationLang: string | undefined): PrintedLangAttrs {
  if (/[가-힣]/.test(text)) return explanationLangAttrs(explanationLang)
  return { lang: explanationLang ?? 'en' }
}
