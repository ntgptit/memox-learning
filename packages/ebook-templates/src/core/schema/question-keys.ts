import type { EbookBlock } from './blocks.ts'
import type { EbookExplanation } from './explanation.ts'
import { parseTranslationKey, translationKey } from './ids.ts'
import { extractPrintedTexts } from './printed-text.ts'

interface QuestionDocument {
  explanation?: EbookExplanation
  pages: ReadonlyArray<{ blocks: readonly EbookBlock[] }>
}

const QUESTION_KEY_RE = /^(?:prompt|itemPrompt|groupPrompt|partPrompt):/
const BLANK_TOKEN_RE = /\{\{blank(?::[^}]*)?\}\}/g

/** A printed mark such as a circled letter, a number or a blank reads the same in every language. */
function hasWord(text: string): boolean {
  return /\p{L}/u.test(text.replace(BLANK_TOKEN_RE, ''))
}

/** Keys of the questions and instructions the book prints in words. */
export function extractQuestionTranslationKeys(doc: QuestionDocument): string[] {
  return [...extractPrintedTexts(doc)].filter(([key, text]) => QUESTION_KEY_RE.test(key) && text !== undefined && hasWord(text)).map(([key]) => key)
}

/**
 * The key that also carries the translation of a printed question: the item itself, or the sentence of a fill exercise, which the
 * reader shows once it is answered. Not for a marked explanation, which the reader looks up under its own key only.
 */
export function questionFallbackKeys(doc: QuestionDocument): Map<string, string> {
  const explained = new Set(doc.explanation?.keys)
  const fallbacks = new Map<string, string>()
  for (const key of extractPrintedTexts(doc).keys()) {
    const parsed = parseTranslationKey(key)
    if (parsed?.scope !== 'itemPrompt' || explained.has(key)) continue
    fallbacks.set(key, translationKey.item(parsed.id.slice(parsed.id.indexOf(':') + 1)))
  }
  return fallbacks
}
