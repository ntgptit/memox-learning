import type { ReactNode } from 'react'

import type { TextPresentationStrategy } from '../../core/strategies/contracts.ts'

const GRAMMAR_FORM_RE = /((?:★)?[–~](?:\([^)\s]{1,5}\))?[가-힣ㄱ-ㅎㅏ-ㅣ/]{1,10}(?:\([^)\s]{1,4}\))?)/g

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
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <span key={`gf-${String(idx)}`} data-grammar-form="true" className="whitespace-nowrap">
        {renderStars(part, `gf-${String(idx)}`)}
      </span>
    ) : (
      renderStars(part, `tx-${String(idx)}`)
    ),
  )
}

export const kgiuTextPresentation: TextPresentationStrategy = {
  id: 'kgiu-text',
  rootLang: (sourceLang) => sourceLang ?? 'ko',
  repeatedTranslation: 'hide',
  TextRun: KgiuTextRun,
  splitFillText: (text) => text.split('\n'),
  blankMinChars: (acceptedAnswers) => {
    const longest = (acceptedAnswers ?? []).reduce((max, answer) => Math.max(max, answer.trim().length), 0)
    return longest > 0 ? Math.max(7, Math.min(34, Math.round(longest * 1.45) + 3)) : undefined
  },
}
