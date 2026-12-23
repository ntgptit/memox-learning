import type { ReactNode } from 'react'

export interface InlineChoiceMarkProps {
  readonly state: 'wrong' | 'correct' | 'revealed'
}

/**
 * How running text is set. A kit without it keeps plain text: no language tag on the book root,
 * no signs set apart, one run per fill segment, every translation shown, and blanks that do not hint at the length of the answer.
 */
export interface TextPresentationStrategy {
  readonly id: string
  /** Language tag of the book root; fonts pick glyph widths by it. */
  readonly rootLang: (sourceLang: string | undefined) => string
  /** Hides a translation that only repeats the source, such as a name. */
  readonly repeatedTranslation?: 'hide'
  /** Wraps a blank inside a text together with the signs that touch it, so CSS can keep them on one line. */
  readonly blankPunctuation?: 'bound'
  readonly TextRun: (props: { text: string }) => ReactNode
  /** Printed lines of a fill segment. */
  readonly splitFillText: (text: string) => readonly string[]
  /** Width of a blank in characters, from the answers the book prints. */
  readonly blankMinChars: (acceptedAnswers: readonly string[] | undefined) => number | undefined
}
