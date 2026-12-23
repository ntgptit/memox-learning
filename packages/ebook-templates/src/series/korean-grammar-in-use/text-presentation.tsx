import type { ReactNode } from 'react'

import type { ItemPictureStrategy, TextPresentationStrategy, TranslationStrategy, WideTableStrategy } from '../../core/strategies/contracts.ts'

const GRAMMAR_FORM_RE = /((?:★)?[–~](?:\([^)\s]{1,5}\))?[가-힣ㄱ-ㅎㅏ-ㅣ/]{1,10}(?:\([^)\s]{1,4}\))?)/g

/** The dash and the first syllable after it; narrow table cells may break the rest of the form. */
const FORM_HEAD_RE = /^(?:★)?[–~](?:\([^)\s]{1,5}\))?[가-힣ㄱ-ㅎㅏ-ㅣ/]/

function renderStars(text: string, keyPrefix: string): ReactNode {
  if (!text.includes('★')) return text
  return text.split(/(★)/g).map((piece, idx) =>
    piece === '★' ? (
      <sup key={`${keyPrefix}-st-${String(idx)}`} className="kgiu-star-mark">
        ★
      </sup>
    ) : (
      piece
    ),
  )
}

/** Raises the footnote star and keeps a grammar form such as "–다고" on one line. */
function KgiuTextRun({ text }: { text: string }): ReactNode {
  const parts = text.split(GRAMMAR_FORM_RE)
  if (parts.length <= 1) return renderStars(text, 'tx')
  return parts.map((part, idx) => {
    if (idx % 2 === 0) return renderStars(part, `tx-${String(idx)}`)
    const head = FORM_HEAD_RE.exec(part)?.[0] ?? part
    return (
      <span key={`gf-${String(idx)}`} data-grammar-form="true" className="whitespace-nowrap">
        <span data-form-head="" className="whitespace-nowrap">
          {renderStars(head, `gf-${String(idx)}`)}
        </span>
        {part.slice(head.length)}
      </span>
    )
  })
}

export const kgiuTextPresentation: TextPresentationStrategy = {
  id: 'kgiu-text',
  rootLang: (sourceLang) => sourceLang ?? 'ko',
  blankPunctuation: 'bound',
  TextRun: KgiuTextRun,
  splitFillText: (text) => text.split('\n'),
  blankMinChars: (acceptedAnswers) => {
    const longest = (acceptedAnswers ?? []).reduce((max, answer) => Math.max(max, answer.trim().length), 0)
    return longest > 0 ? Math.max(7, Math.min(34, Math.round(longest * 1.45) + 3)) : undefined
  },
}

export const kgiuTranslations: TranslationStrategy = { id: 'kgiu-translations', repeated: 'hide', fillSentences: 'below', titles: 'below' }

export const kgiuItemPictures: ItemPictureStrategy = { id: 'kgiu-item-pictures', size: 'readable' }

export const kgiuWideTables: WideTableStrategy = { id: 'kgiu-wide-tables', scroll: 'hold-first-column' }
