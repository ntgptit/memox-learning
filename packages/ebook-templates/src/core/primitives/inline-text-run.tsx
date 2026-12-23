import { createContext, useContext, type ReactNode } from 'react'

import type { TextPresentationStrategy } from '../strategies/text-contracts.ts'

/** How the kit sets running text; absent when the book keeps plain text. */
export const TextPresentationContext = createContext<TextPresentationStrategy | undefined>(undefined)

const ENDING_START = /(?<![^\s/(\u00B7])([-\u2013][\uAC00-\uD7A3\u3131-\u3163(][^\s/,]{0,7})/gu

function keepEndingsWhole(text: string): ReactNode {
  const parts = text.split(ENDING_START)
  if (parts.length === 1) return text
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <span key={`ending-${String(idx)}`} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** A run of text without markup, drawn by the kit when it has a say; otherwise grammar endings stay on one line. */
export function InlineTextRun({ text }: { text: string }): ReactNode {
  const presentation = useContext(TextPresentationContext)
  return presentation === undefined ? keepEndingsWhole(text) : <presentation.TextRun text={text} />
}

/** A text with a blank: the kit says whether the signs that touch the blank are bound to it. */
export function BlankPunctuationSwitch({ free, bound }: { free: () => ReactNode; bound: () => ReactNode }): ReactNode {
  return useContext(TextPresentationContext)?.blankPunctuation === 'bound' ? bound() : free()
}
