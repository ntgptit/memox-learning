import type { ReactNode } from 'react'

import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import type { ChoiceOptionRenderProps, QuestionPresentationStrategy } from '../../../../core/strategies/contracts.ts'
import { EvidenceMobileChips, useStudyGuide } from '../../../../core/study-guide/index.ts'

const SCORE_SUFFIX = /^([\s\S]*?)(\s*[(\uFF08][^)\uFF09]*\d+\s*점[^)\uFF09]*[)\uFF09])$/

function renderDirectiveText(text: string): ReactNode {
  const match = SCORE_SUFFIX.exec(text.trim())
  if (!match) return renderInlineEmphasis(text)
  return (
    <>
      <span>{renderInlineEmphasis(match[1] ?? '')}</span>
      <span className="eb-muted-ink font-normal">{renderInlineEmphasis(match[2] ?? '')}</span>
    </>
  )
}

function ExamChoiceOption({
  itemId,
  optionId,
  choiceLayout,
  label,
  selected,
  disabled,
  ariaLabel,
  onSelect,
}: ChoiceOptionRenderProps): ReactNode {
  const { setActiveAnchorId } = useStudyGuide()
  const anchorId = itemId ? `option:${itemId}:${optionId}` : undefined
  const endAnchorId = itemId ? `option-end:${itemId}:${optionId}` : undefined
  const isRow = choiceLayout === 'row'

  return (
    <div className="flex min-w-0 flex-col">
      <button
        type="button"
        onClick={onSelect}
        onMouseEnter={anchorId ? () => setActiveAnchorId(anchorId) : undefined}
        onMouseLeave={anchorId ? () => setActiveAnchorId(null) : undefined}
        onFocus={anchorId ? () => setActiveAnchorId(anchorId) : undefined}
        onBlur={anchorId ? () => setActiveAnchorId(null) : undefined}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={stripInlineEmphasis(ariaLabel)}
        data-choice-selected={selected ? '' : undefined}
        data-evidence-anchor={anchorId}
        className={`eb-choice-btn tr-exam-choice flex min-h-11 items-center justify-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-75 sm:min-h-9 sm:items-baseline sm:py-1.5 ${
          isRow ? 'w-full' : 'w-full sm:-ml-2.5 sm:w-[calc(100%+0.625rem)]'
        } ${selected ? 'eb-choice-selected' : 'border-transparent'}`}
      >
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-pretty">
          <span className="min-w-0">
            {label}
            {endAnchorId ? <span data-evidence-anchor={endAnchorId} className="inline-block h-[1em] w-px align-baseline opacity-0" /> : null}
          </span>
          {itemId ? <EvidenceMobileChips itemId={itemId} optionId={optionId} /> : null}
        </span>
      </button>
    </div>
  )
}

export const examPaperQuestionStrategy: QuestionPresentationStrategy = {
  id: 'exam-paper',
  BlockPrompt: ({ source, translated, audioCue, replayControl, outdatedLabel }) => (
    <div data-tr-block-prompt="" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {source ? (
          <p className="text-pretty text-base font-medium leading-snug sm:text-[17px]">{renderDirectiveText(source)}</p>
        ) : null}
        {translated ? (
          <p className="eb-muted-ink text-pretty text-sm leading-relaxed">
            {renderInlineEmphasis(translated)}
          </p>
        ) : null}
      </div>
      {audioCue || replayControl || outdatedLabel ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {audioCue}
          {replayControl}
          {outdatedLabel ? <span className="eb-muted-ink text-sm font-medium">{outdatedLabel}</span> : null}
        </div>
      ) : null}
    </div>
  ),
  ItemFrame: ({ sourceLabel, continuedFrom, number, prompt, media, audioCue, gradeBadge, cueChips, translationSource, hint, materials, sourceCitation, children }) => {
    const hasInlineHeader =
      prompt !== undefined ||
      media !== null ||
      audioCue !== undefined ||
      gradeBadge !== undefined ||
      cueChips !== undefined
    const bodyClass =
      number === null
        ? 'flex min-w-0 flex-1 flex-col gap-2.5'
        : hasInlineHeader
          ? 'col-span-2 flex min-w-0 flex-col gap-2.5 sm:col-span-1 sm:col-start-2'
          : 'col-span-2 row-start-2 flex min-w-0 flex-col gap-2.5 sm:col-span-1 sm:col-start-2 sm:row-start-1'
    return (
      <div
        data-tr-exam-item=""
        data-item-label={sourceLabel}
        data-item-continued={continuedFrom}
        className={
          number !== null
            ? `grid grid-cols-[auto_minmax(0,1fr)] ${hasInlineHeader ? 'items-baseline' : 'items-start'} gap-x-1.5 gap-y-2.5 sm:gap-x-2.5 sm:gap-y-3`
            : 'flex flex-col gap-2.5'
        }
      >
        {number !== null ? (
          <span data-numbered-row="" className="col-start-1 row-start-1 shrink-0">
            {number}
          </span>
        ) : null}
        {hasInlineHeader ? (
          <div className={`${number !== null ? 'col-start-2 row-start-1 ' : ''}flex min-w-0 flex-wrap items-baseline justify-between gap-2`}>
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-2">
              {media}
              {prompt}
              {audioCue}
              {cueChips}
            </div>
            {gradeBadge}
          </div>
        ) : null}
        <div className={bodyClass}>
          {translationSource}
          {hint}
          {materials}
          {children}
          {sourceCitation ? (
            <p data-source-citation="" className="tr-source mt-0.5 text-right text-[11px] leading-4">
              {renderInlineEmphasis(sourceCitation)}
            </p>
          ) : null}
        </div>
      </div>
    )
  },
  ChoiceList: ({ groupProps, choiceLayout, children }) => (
    <div
      {...groupProps}
      data-choice-layout={choiceLayout === 'row' ? 'options-row' : 'options-wrap'}
      className={choiceLayout === 'row' ? 'grid grid-cols-2 gap-x-2.5 gap-y-1.5 sm:grid-cols-4 sm:gap-x-3' : 'flex flex-col gap-1'}
    >
      {children}
    </div>
  ),
  ChoiceOption: ExamChoiceOption,
  VisualOptionGrid: ({ groupProps, children }) => (
    <div
      {...groupProps}
      data-choice-layout="image-grid"
      className="tr-visual-grid grid w-full grid-cols-2 gap-2.5 has-[[data-chart-option]]:grid-cols-1 sm:grid-cols-2 sm:gap-4 has-[[data-chart-option]]:sm:grid-cols-2"
    >
      {children}
    </div>
  ),
  VisualOptionCard: ({ itemId, optionId, badge, caption, kind, media, chartId, selected, disabled, ariaLabel, onSelect }) => {
    const mediaId = chartId ?? `tr-visual-${optionId}`
    const anchorId = itemId ? `option:${itemId}:${optionId}` : undefined
    const endAnchorId = itemId ? `option-end:${itemId}:${optionId}` : undefined
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <div
          data-chart-option={kind === 'chart' ? mediaId : undefined}
          data-visual-kind={kind}
          data-choice-selected={selected ? '' : undefined}
          data-evidence-anchor={anchorId}
          className={`tr-visual-option ${kind === 'chart' ? 'eb-chart-option' : 'eb-image-card'} relative flex w-full flex-col overflow-hidden rounded-xl border transition-all ${
            selected ? 'eb-choice-selected' : ''
          }`}
        >
          <button
            type="button"
            onClick={onSelect}
            disabled={disabled}
            aria-pressed={selected}
            aria-describedby={mediaId}
            aria-label={stripInlineEmphasis(ariaLabel)}
            data-tr-visual-badge=""
            className="tr-visual-badge-bar tr-serif flex w-full items-center justify-between gap-1.5 border-b px-2.5 py-1.5 text-left text-base font-bold leading-none transition-colors after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-85 sm:px-3 sm:py-2 sm:text-lg"
          >
            <span className="eb-option-badge inline-flex items-center leading-none">{badge}</span>
            {selected ? (
              <span
                aria-hidden="true"
                className="tr-visual-check inline-flex size-4.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold leading-none sm:size-5"
              >
                ✓
              </span>
            ) : null}
          </button>
          <div id={mediaId} className="pointer-events-none flex min-w-0 flex-1 flex-col">
            <div
              data-tr-visual-frame=""
              className={`tr-visual-frame flex w-full items-center justify-center ${
                kind === 'image' ? 'aspect-[4/3] overflow-hidden p-1 sm:p-2' : 'p-2.5'
              }`}
            >
              {media}
            </div>
            {caption ? (
              <span className="w-full border-t border-[var(--eb-paper-edge)]/70 px-2.5 py-1.5 text-center text-pretty text-xs font-medium sm:text-sm">
                {renderInlineEmphasis(caption)}
              </span>
            ) : null}
          </div>
          {endAnchorId ? <span data-evidence-anchor={endAnchorId} className="pointer-events-none absolute top-1/2 right-0 h-4 w-px -translate-y-1/2 opacity-0" /> : null}
        </div>
        {itemId ? <EvidenceMobileChips itemId={itemId} optionId={optionId} /> : null}
      </div>
    )
  },
}
