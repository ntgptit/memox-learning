import type { ReactNode } from 'react'

export interface InlineChoiceMarkProps {
  readonly state: 'wrong' | 'correct' | 'revealed'
}

/**
 * How running text is set. A kit without it keeps plain text: no language tag on the book root,
 * no signs set apart, one run per fill segment, and blanks that do not hint at the length of the answer.
 */
export interface TextPresentationStrategy {
  readonly id: string
  /** Language tag of the book root; fonts pick glyph widths by it. */
  readonly rootLang: (sourceLang: string | undefined) => string
  /** Wraps a blank inside a text together with the signs that touch it, so CSS can keep them on one line. */
  readonly blankPunctuation?: 'bound'
  readonly TextRun: (props: { text: string }) => ReactNode
  /** Printed lines of a fill segment. */
  readonly splitFillText: (text: string) => readonly string[]
  /** Width of a blank in characters, from the answers the book prints. */
  readonly blankMinChars: (acceptedAnswers: readonly string[] | undefined) => number | undefined
}

/** Which translations are drawn. It belongs to the book, so it also applies in reading mode. A kit without it draws every one, and none for the sentences of a fill exercise or for titles. */
export interface TranslationStrategy {
  readonly id: string
  /** Hides a translation that adds nothing: it repeats the source, such as a name, or holds only blanks and signs. */
  readonly repeated?: 'hide'
  /** Draws the translation of a fill sentence under it. `'without-answer'` holds back one that could tell the answer until the learner can no longer change theirs. */
  readonly fillSentences?: 'below' | 'without-answer'
  /** Draws the translation of a printed title under it: a note, a passage, a grammar point, a word list or a card. The title of a tip is its label and keeps none. */
  readonly titles?: 'below'
}
