import { z } from 'zod'

import type { EbookBlock } from './blocks.ts'
import { extractPrintedTexts } from './printed-text.ts'

/** The texts that explain the lesson, as opposed to the language being learnt. The app draws them in the language the reader picks. */
export const explanationSchema = z
  .object({
    language: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, 'language must be a language code such as "en"'),
    keys: z.array(z.string().min(1)).min(1),
  })
  .strict()

export type EbookExplanation = z.infer<typeof explanationSchema>

export function refineExplanation(
  doc: { explanation?: EbookExplanation; pages: ReadonlyArray<{ blocks: readonly EbookBlock[] }> },
  ctx: z.RefinementCtx,
): void {
  if (doc.explanation === undefined) return
  const printed = extractPrintedTexts(doc)
  const seen = new Set<string>()
  doc.explanation.keys.forEach((key, idx) => {
    const path = ['explanation', 'keys', idx]
    if (seen.has(key)) ctx.addIssue({ code: 'custom', path, message: `Duplicate explanation key "${key}"` })
    else if (!printed.has(key)) ctx.addIssue({ code: 'custom', path, message: `Explanation key "${key}" is not a printed text of this chapter` })
    seen.add(key)
  })
}

/** The translation keys that may be marked as an explanation. */
export function extractExplainableKeys(doc: { pages: ReadonlyArray<{ blocks: readonly EbookBlock[] }> }): string[] {
  return [...extractPrintedTexts(doc).keys()].sort()
}
