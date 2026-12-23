import type { ReactNode } from 'react'

import { useHost } from '../../../../core/kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { useAsideContinuation } from '../../../../core/strategies/aside-context.tsx'
import { useStudyGuide } from '../../../../core/study-guide/index.ts'
import { explanationLines, recipeSteps } from '../model/recipe-lines.ts'
import { PotIcon } from './ornaments.tsx'

type NoteTone = 'info' | 'tip' | 'culture' | 'pronunciation' | 'warning'

interface NoteProps {
  tone: NoteTone
  title?: string
  body?: string
  translation?: string
  continuation?: boolean
  children: ReactNode
}

function RecipeCard({ title, body, translation, children }: Omit<NoteProps, 'tone' | 'continuation'>) {
  const host = useHost()
  const label = stripInlineEmphasis(title) ?? host.t('ebook.tip.badge')
  if (!body) {
    return (
      <aside data-tone="tip" aria-label={label} className="tr-recipe-card flex gap-3.5 rounded-3xl px-4 py-5 sm:px-7">
        <PotIcon className="tr-pot size-7 shrink-0" filled />
        <div className="tr-recipe-body flex flex-col gap-2 text-sm leading-6 sm:text-base sm:leading-7">{children}</div>
      </aside>
    )
  }
  const steps = recipeSteps(body, translation)
  const singleUnnumbered = steps.length === 1 && steps[0]?.number === undefined
  return (
    <aside data-tone="tip" aria-label={label} className="tr-recipe-card rounded-3xl px-4 py-5 sm:px-7">
      <ol className="tr-recipe-body flex flex-col gap-2.5">
        {steps.map((step, idx) => (
          <li key={idx} className="flex items-start gap-x-3.5">
            <PotIcon className="tr-pot mt-0.5 size-7 shrink-0" number={step.number} filled={singleUnnumbered} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {step.number !== undefined ? <span className="sr-only">{`${String(step.number)}.`}</span> : null}
              {step.lines.map((line, lineIdx) => (
                <p key={lineIdx} className="tr-recipe-line tr-serif text-pretty text-sm leading-6 sm:text-base sm:leading-7">
                  {renderInlineEmphasis(line)}
                </p>
              ))}
              {step.bullets.length > 0 ? (
                <ul className="tr-recipe-line tr-serif flex flex-col text-sm leading-6 sm:text-base sm:leading-7">
                  {step.bullets.map((bullet) => (
                    <li key={bullet}>
                      <span aria-hidden="true">– </span>
                      {renderInlineEmphasis(bullet)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {step.translation.map((line, lineIdx) => (
                <p key={`vi-${String(lineIdx)}`} className="tr-recipe-vi text-pretty text-xs leading-5 sm:text-sm sm:leading-6">
                  {renderInlineEmphasis(line)}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </aside>
  )
}

function Explanation({ title, body, translation, continuation, children }: Omit<NoteProps, 'tone'>) {
  const { inAsideColumn, isContinuation, noteBlockId, ownerBlockId, ownerHasBlockPrompt, desktopCapAbove } = useAsideContinuation()
  const { isBlockGuideVisible, isNoteGuideVisible } = useStudyGuide()
  const effectiveContinuation = isContinuation || continuation === true
  const showTitlePill = Boolean(title) && !effectiveContinuation
  const showMobileOnlyPill = Boolean(title) && desktopCapAbove === true && !showTitlePill
  const showTopCorner = inAsideColumn && !effectiveContinuation && showTitlePill
  const guideVisible = noteBlockId !== undefined ? isNoteGuideVisible(noteBlockId) : isBlockGuideVisible(ownerBlockId)
  const promptOffsetClass = inAsideColumn && effectiveContinuation && ownerHasBlockPrompt ? 'sm:pt-11' : ''

  const mobileAsideClass = inAsideColumn
    ? 'max-sm:border-0 max-sm:p-0'
    : 'max-sm:rounded-2xl max-sm:border max-sm:bg-[var(--eb-surface-soft)]/50 max-sm:p-4'

  const frameClass = showTopCorner
    ? `tr-haeseol tr-haeseol-start relative flex flex-1 flex-col gap-2 border-l pl-4 text-sm leading-6 ${mobileAsideClass} sm:rounded-tl-[20px] sm:border-t sm:pl-6 sm:pt-5`
    : `tr-haeseol flex flex-1 flex-col gap-2 border-l pl-4 text-sm leading-6 ${mobileAsideClass} sm:pl-6 ${promptOffsetClass}`

  const pillNode =
    showTitlePill && title ? (
      <span
        className={`tr-haeseol-pill self-start rounded-[calc(0.5lh+0.125rem)] px-3 py-0.5 text-xs font-bold leading-4 ${
          showTopCorner ? 'sm:absolute sm:top-0 sm:left-5 sm:-translate-y-1/2' : ''
        }`}
      >
        {renderInlineEmphasis(title)}
      </span>
    ) : showMobileOnlyPill && title ? (
      <span className="tr-haeseol-pill self-start rounded-[calc(0.5lh+0.125rem)] px-3 py-0.5 text-xs font-bold leading-4 sm:hidden">
        {renderInlineEmphasis(title)}
      </span>
    ) : null

  if (!guideVisible) {
    if (!inAsideColumn) {
      return (
        <aside data-tone="info" className="eb-muted-ink text-xs leading-5">
          {children}
        </aside>
      )
    }
    return (
      <aside
        data-tone="info"
        data-aside-continuation={effectiveContinuation ? 'true' : undefined}
        className={frameClass}
      >
        {pillNode}
        {children}
      </aside>
    )
  }

  if (!body) {
    return (
      <aside
        data-tone="info"
        data-aside-continuation={effectiveContinuation ? 'true' : undefined}
        className={frameClass}
      >
        {pillNode}
        <div>{children}</div>
      </aside>
    )
  }

  const lines = explanationLines(body)
  const source = lines.filter((line) => line.kind === 'source')
  const text = lines.filter((line) => line.kind !== 'source')
  const sourceLine =
    source.length > 0 ? <p className="tr-source text-right text-[11px] leading-4">{source.map((line) => line.text).join(' · ')}</p> : null
  if (!showTitlePill && text.length === 0) return <aside data-tone="info">{sourceLine}</aside>

  return (
    <aside
      data-tone="info"
      data-aside-continuation={effectiveContinuation ? 'true' : undefined}
      className={frameClass}
    >
      {pillNode}
      <div className="flex flex-col gap-0.5">
        {text.map((line, idx) =>
          line.kind === 'answer' ? (
            <p key={idx} className="font-medium">
              {line.lead}
              <span className="tr-answer">{renderInlineEmphasis(line.text)}</span>
              {line.rest ? renderInlineEmphasis(line.rest) : null}
            </p>
          ) : line.kind === 'correct-option' ? (
            <p key={idx} className="text-pretty">
              <span className="tr-answer">{line.badge}</span>
              {line.text ? <> {renderInlineEmphasis(line.text)}</> : null}
              {line.tail ? (
                <>
                  {' '}
                  <span className="tr-answer">{line.tail}</span>
                </>
              ) : null}
            </p>
          ) : (
            <p key={idx} className="text-pretty">
              {renderInlineEmphasis(line.text)}
            </p>
          ),
        )}
      </div>
      {translation ? (
        <p className="eb-muted-ink mt-1.5 border-t border-dashed border-[var(--eb-paper-edge)]/70 pt-2 whitespace-pre-line text-pretty text-xs leading-5">
          {renderInlineEmphasis(translation)}
        </p>
      ) : null}
      {sourceLine}
    </aside>
  )
}

export function RecipeNote({ tone, title, body, translation, continuation, children }: NoteProps) {
  const host = useHost()
  if (tone === 'tip') return <RecipeCard title={title} body={body} translation={translation}>{children}</RecipeCard>
  if (tone === 'culture') {
    return (
      <aside data-tone={tone} className="flex flex-col gap-2 text-sm">
        <span className="tr-tip-band self-start px-2 py-1 text-xs font-extrabold tracking-wider">{title ? renderInlineEmphasis(title) : host.t('ebook.tip.badge')}</span>
        <div className="leading-relaxed">{children}</div>
      </aside>
    )
  }
  if (tone === 'warning') {
    if (!body) {
      return (
        <aside data-tone={tone} className="tr-warning flex flex-col gap-2 border-l-4 py-1 pl-4 text-sm">
          {title ? <div className="font-bold">{renderInlineEmphasis(title)}</div> : null}
          <div className="leading-relaxed">{children}</div>
        </aside>
      )
    }
    return (
      <aside data-tone={tone} className="tr-vocab-hint flex items-center gap-x-1.5 text-xs leading-5 sm:pl-11">
        <PotIcon className="tr-vocab-pot h-4 w-5 shrink-0" filled />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-semibold">
            {title ? <span>{`${stripInlineEmphasis(title) ?? ''} `}</span> : null}
            {renderInlineEmphasis(body)}
          </p>
          {translation ? <p className="eb-muted-ink text-pretty text-xs">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      </aside>
    )
  }
  return <Explanation title={title} body={body} translation={translation} continuation={continuation}>{children}</Explanation>
}
