import { Fragment, type ReactNode } from 'react'

import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { useHost } from '../../core/kit/context.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { QuestionBlockPromptProps } from '../../core/strategies/contracts.ts'
import { renderInlineWithCross } from './notes.tsx'

const LEADING_NUMBER_RE = /^(\d+)\.\s+([\s\S]+)$/
const LEADING_RANGE_RE = /^(\[\d+~\d+\])\s+([\s\S]+)$/
const REVIEW_SPEAKER_RE = /^([가나다라]:)\s*([\s\S]*)$/

export function splitLeadingPromptNumber(source: string | undefined): { readonly num?: string; readonly range?: string; readonly text?: string } {
  if (!source) return {}
  const trimmed = source.trim()
  const match = LEADING_NUMBER_RE.exec(trimmed)
  if (match) return { num: match[1], text: match[2] }
  const rangeMatch = LEADING_RANGE_RE.exec(trimmed)
  if (rangeMatch) return { range: rangeMatch[1], text: rangeMatch[2] }
  return { text: source }
}

export function SejongBlockPrompt({
  source,
  explanationLang,
  translated,
  audioCue,
  replayControl,
  outdatedLabel,
}: QuestionBlockPromptProps): ReactNode {
  const host = useHost()
  const { num, range, text } = splitLeadingPromptNumber(source)
  return (
    <div data-sj-block-prompt="" className="sj-block-prompt flex flex-wrap items-start justify-between gap-2">
      <div className="sj-block-prompt-row flex min-w-0 items-start">
        {num ? <span data-sj-prompt-num="" data-sj-number="" className="sj-prompt-num shrink-0 tabular-nums">{num}</span> : null}
        {text || range || translated ? (
          <div className="sj-block-prompt-copy flex min-w-0 flex-col">
            {text || range ? (
              <p {...explanationLangAttrs(explanationLang)} className="sj-block-prompt-source text-pretty">
                {range ? <span data-sj-range-tag="" className="sj-review-range-tag">{range} </span> : null}
                {text ? renderInlineWithCross(text, 'prompt') : null}
              </p>
            ) : null}
            {translated ? (
              <p
                lang={host.translationLang}
                className={text ? 'sj-gloss sj-block-prompt-gloss text-pretty' : 'sj-block-prompt-source text-pretty'}
              >
                {renderInlineEmphasis(translated)}
              </p>
            ) : null}
          </div>
        ) : null}
        {audioCue}
        {replayControl}
      </div>
      {outdatedLabel ? <span className="eb-muted-ink text-sm font-medium">{outdatedLabel}</span> : null}
    </div>
  )
}

function renderBlanksInText(text: string): ReactNode {
  const parts = text.split(/(_{3,})/)
  return parts.map((part, pIdx) =>
    /^_{3,}$/.test(part) ? (
      <Fragment key={pIdx}><span data-sj-review-blank="" data-sj-blank="" aria-hidden="true" className="sj-review-blank" /><span className="sr-only">빈칸</span></Fragment>
    ) : (
      <Fragment key={pIdx}>{renderInlineEmphasis(part)}</Fragment>
    ),
  )
}

export function renderReviewPrompt(text: string): ReactNode {
  return (
    <div className="sj-review-prompt-lines flex flex-col">
      {text.split('\n').map((line, lIdx) => {
        const sp = REVIEW_SPEAKER_RE.exec(line.trim())
        if (sp) {
          return (
            <p key={lIdx} data-sj-review-line="dialogue" className="sj-review-prompt-text sj-review-dialogue-line text-pretty">
              <span className="sj-review-speaker">{sp[1]}</span>
              <span className="sj-review-dialogue-text">{renderBlanksInText(sp[2] ?? '')}</span>
            </p>
          )
        }
        return (
          <p key={lIdx} className="sj-review-prompt-text text-pretty">
            {renderBlanksInText(line)}
          </p>
        )
      })}
    </div>
  )
}
