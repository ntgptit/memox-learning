import { createContext, useContext, type ReactNode } from 'react'

import type { TextPresentationStrategy } from '../strategies/text-contracts.ts'

/** How the kit sets running text; absent when the book keeps plain text. */
export const TextPresentationContext = createContext<TextPresentationStrategy | undefined>(undefined)

/** A run of text without markup, drawn by the kit when it has a say. */
export function InlineTextRun({ text }: { text: string }): ReactNode {
  const presentation = useContext(TextPresentationContext)
  return presentation === undefined ? text : <presentation.TextRun text={text} />
}
