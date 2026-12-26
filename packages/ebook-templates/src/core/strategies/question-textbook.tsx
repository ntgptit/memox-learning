import { explanationLangAttrs } from '../explanation/lang-attrs.ts'
import { BookChartOptionCard, BookChoiceButton } from '../primitives/book-choice-controls.tsx'
import { BookCorrectMark } from '../primitives/book-correct-mark.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/book-inline-text.tsx'
import { EvidenceMobileChips } from '../study-guide/index.ts'
import type { QuestionPresentationStrategy } from './contracts.ts'

export const textbookQuestionStrategy: QuestionPresentationStrategy = {
  id: 'textbook',
  BlockPrompt: ({ source, explanationLang, translated, audioCue, replayControl, outdatedLabel, continued }) => (
    <div className={continued && !audioCue && !replayControl && !outdatedLabel ? 'sr-only' : 'flex flex-wrap items-center justify-between gap-2'}>
      <div className="flex flex-wrap items-center gap-3">
        {source || translated ? (
          <div data-continued-prompt={continued ? 'hidden' : undefined} className={continued ? 'sr-only' : 'flex max-w-prose flex-col gap-0.5'}>
            {source ? <p {...explanationLangAttrs(explanationLang)} className="text-pretty text-sm font-semibold">{renderInlineEmphasis(source)}</p> : null}
            {translated ? (
              <p className={source ? 'eb-muted-ink text-pretty text-sm' : 'text-pretty text-sm font-semibold'}>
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
  ),
  ItemFrame: ({ sourceLabel, continuedFrom, number, prompt, media, audioCue, gradeBadge, cueChips, translationSource, hint, materials, sourceCitation, children }) => {
    const hasHeader =
      number !== null ||
      prompt !== undefined ||
      media !== null ||
      audioCue !== undefined ||
      gradeBadge !== undefined ||
      cueChips !== undefined
    return (
      <div data-item-label={sourceLabel} data-item-continued={continuedFrom} className="flex flex-col gap-2.5">
        {hasHeader ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div data-numbered-row="" className="flex min-w-0 flex-1 items-baseline gap-2">
              <span className="shrink-0">{number}</span>
              <div data-row-body="" className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {media}
                {prompt}
                {audioCue}
                {cueChips}
              </div>
            </div>
            {gradeBadge}
          </div>
        ) : null}
        {translationSource}
        {hint}
        {materials}
        {children}
        {sourceCitation ? (
          <p data-source-citation="" className="eb-muted-ink mt-1 text-right text-xs">
            {renderInlineEmphasis(sourceCitation)}
          </p>
        ) : null}
      </div>
    )
  },
  ChoiceList: ({ groupProps, choiceLayout, children }) => (
    <div
      {...groupProps}
      data-choice-layout={choiceLayout === 'row' ? 'options-row' : 'options-wrap'}
      className={choiceLayout === 'row' ? 'grid grid-cols-2 gap-2 sm:grid-cols-4' : 'flex flex-wrap gap-2'}
    >
      {children}
    </div>
  ),
  ChoiceOption: ({ itemId, optionId, label, selected, disabled, compact, correctMark, ariaLabel, onSelect }) => (
    <span className="inline-flex flex-col">
      <span data-evidence-anchor={itemId ? `option:${itemId}:${optionId}` : undefined} className="inline-flex">
        <BookChoiceButton compact={compact} disabled={disabled} selected={selected} correctMark={correctMark} ariaLabel={ariaLabel} onClick={onSelect}>
          <span>
            {label}
            {itemId ? <span data-evidence-anchor={`option-end:${itemId}:${optionId}`} className="inline-block h-[1em] w-px align-baseline opacity-0" /> : null}
          </span>
        </BookChoiceButton>
      </span>
      {itemId ? <EvidenceMobileChips itemId={itemId} optionId={optionId} /> : null}
    </span>
  ),
  VisualOptionGrid: ({ groupProps, children }) => (
    <div {...groupProps} data-choice-layout="image-grid" className="mx-auto grid w-full max-w-xl grid-cols-2 gap-2.5 px-2 sm:gap-4 sm:px-6">
      {children}
    </div>
  ),
  VisualOptionCard: ({ itemId, optionId, badge, caption, kind, media, chartId, selected, disabled, correctMark, ariaLabel, onSelect }) => {
    const anchorId = itemId ? `option:${itemId}:${optionId}` : undefined
    const mark = correctMark === undefined ? null : <span className="mt-1 text-center"><BookCorrectMark label={correctMark} /></span>
    const endAnchorId = itemId ? `option-end:${itemId}:${optionId}` : undefined
    if (kind === 'chart') {
      return (
        <div data-evidence-anchor={anchorId} className="relative flex w-full flex-col">
          <BookChartOptionCard
            badge={badge}
            caption={caption}
            chartId={chartId ?? 'chart-option'}
            chart={media}
            disabled={disabled}
            selected={selected}
            onClick={onSelect}
          />
          {endAnchorId ? <span data-evidence-anchor={endAnchorId} className="pointer-events-none absolute top-1/2 right-0 h-4 w-px -translate-y-1/2 opacity-0" /> : null}
          {mark}
          {itemId ? <EvidenceMobileChips itemId={itemId} optionId={optionId} /> : null}
        </div>
      )
    }
    return (
      <div data-evidence-anchor={anchorId} className="relative flex w-full flex-col">
        <button
          type="button"
          onClick={onSelect}
          disabled={disabled}
          aria-pressed={selected}
          aria-label={stripInlineEmphasis(ariaLabel)}
          data-choice-selected={selected ? '' : undefined}
          data-choice-correct-revealed={correctMark === undefined ? undefined : ''}
          className={`eb-image-card relative flex min-h-11 w-full flex-col overflow-hidden rounded-xl border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-75 ${
            selected ? 'eb-choice-selected' : ''
          }`}
        >
        <span className="eb-option-badge absolute top-2 left-2 z-10 inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm font-bold leading-none shadow-2xs">
          {badge}
        </span>
        {selected ? (
          <span
            aria-hidden="true"
            className="eb-selected-check absolute top-2 right-2 z-10 inline-flex size-6 items-center justify-center rounded-full shadow-2xs"
          >
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
        ) : null}
        <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg">{media}</div>
        {caption ? <span className="mt-1.5 w-full text-center text-pretty text-sm font-semibold">{renderInlineEmphasis(caption)}</span> : null}
        </button>
        {endAnchorId ? <span data-evidence-anchor={endAnchorId} className="pointer-events-none absolute top-1/2 right-0 h-4 w-px -translate-y-1/2 opacity-0" /> : null}
        {mark}
        {itemId ? <EvidenceMobileChips itemId={itemId} optionId={optionId} /> : null}
      </div>
    )
  },
}
