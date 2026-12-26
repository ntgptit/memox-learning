import type { ReactNode } from 'react'

import { itemPromptParts } from '../../core/blocks/exercise-translations.ts'
import { useHost } from '../../core/kit/context.tsx'
import { BookChoiceButton } from '../../core/primitives/book-choice-controls.tsx'
import { BookCorrectMark } from '../../core/primitives/book-correct-mark.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type {
  ChoiceOptionRenderProps,
  QuestionItemFrameProps,
  QuestionPresentationStrategy,
  VisualOptionCardRenderProps,
} from '../../core/strategies/contracts.ts'
import { textbookQuestionStrategy } from '../../core/strategies/question-textbook.tsx'
import { EvidenceMobileChips } from '../../core/study-guide/index.ts'
import {
  findChoiceItemMeta,
  isCutAssetId,
  SejongChoiceItemContext,
  useSejongChoiceItemContext,
} from './block-lookup.ts'
import { SejongFillBody } from './fill-body.tsx'
import { SejongFillItem } from './fill-item.tsx'
import { useSejongPageBlocks } from './frames.tsx'
import { renderReviewPrompt, SejongBlockPrompt } from './question-prompt.tsx'
import { SejongAnswerBoxFrame, SejongChooseBoxesList, SejongMapOptionsFrame } from './wave3-widgets.tsx'

export { splitLeadingPromptNumber } from './question-prompt.tsx'

function SejongItemFrame(props: QuestionItemFrameProps): ReactNode {
  const host = useHost()
  const pageBlocks = useSejongPageBlocks()
  const meta = findChoiceItemMeta(pageBlocks, props.itemId)
  const ctxValue = {
    isCutRow: meta?.isCutRow === true,
    isQuestionBox: meta?.isQuestionBox === true,
    isQuestionSide: meta?.isQuestionSide === true,
    isOxCards: meta?.isOxCards === true,
    isOxChips: meta?.isOxChips === true,
    isTextOptions: meta?.isTextOptions === true,
    isOptionsRow: meta?.isOptionsRow === true,
    isMatchMany: meta?.isMatchMany === true,
    isChooseBoxes: meta?.isChooseBoxes === true,
    isAnswerBox: meta?.isAnswerBox === true,
    isMapOptions: meta?.isMapOptions === true,
    isShortTextRow: meta?.isShortTextRow === true,
    hasMedia: meta?.hasMedia === true,
    optionAssetIds: meta?.optionAssetIds ?? new Map<string, string>(),
  }
  const hideInvented = !props.sourceLabel && !meta?.inReviewSheet && (meta?.inSet === true || meta?.itemCount === 1)

  if (ctxValue.isMapOptions) return <SejongChoiceItemContext.Provider value={ctxValue}><SejongMapOptionsFrame {...props} /></SejongChoiceItemContext.Provider>
  if (ctxValue.isAnswerBox) return <SejongChoiceItemContext.Provider value={ctxValue}><SejongAnswerBoxFrame {...props} /></SejongChoiceItemContext.Provider>

  if (ctxValue.isMatchMany) {
    return (
      <SejongChoiceItemContext.Provider value={ctxValue}>
        <div data-sj-item={props.itemId} data-sj-match-many="true" className="sj-match-many flex flex-col items-center">
          {props.number ? <span className="sr-only">{props.number}</span> : null}
          {props.prompt ? <div className="sj-match-many-prompt text-center">{props.prompt}</div> : null}
          {props.media ? <div data-sj-picture="" className="sj-match-many-avatar">{props.media}</div> : null}
          {props.audioCue}{props.gradeBadge}{props.hint}{props.materials}{props.children}
        </div>
      </SejongChoiceItemContext.Provider>
    )
  }

  if (ctxValue.isQuestionSide) {
    return (
      <SejongChoiceItemContext.Provider value={ctxValue}>
        <div data-sj-item={props.itemId} data-item-label={props.sourceLabel} data-sj-question-side="true" className="sj-qside flex flex-col sm:flex-row sm:items-start">
          {props.number ? <span className={props.sourceLabel ? 'sj-qside-num shrink-0' : 'sr-only'}>{props.number}</span> : null}
          <div className="sj-qside-left flex flex-col">
            {props.prompt ? <div className="sj-qside-box">{props.prompt}{props.audioCue}{props.gradeBadge}</div> : null}
            {props.hint}{props.materials}
          </div>
          <div className="sj-qside-right min-w-0 flex-1">{props.children}</div>
        </div>
      </SejongChoiceItemContext.Provider>
    )
  }

  if (ctxValue.isOptionsRow) {
    return (
      <SejongChoiceItemContext.Provider value={ctxValue}>
        <div data-sj-item={props.itemId} data-item-label={props.sourceLabel} data-sj-options-row="true" className="sj-options-row-item flex flex-col">
          {props.number && !props.sourceLabel ? <span className="sr-only">{props.number}</span> : null}
          {props.sourceLabel || props.prompt || props.audioCue || props.gradeBadge ? (
            <div className="sj-options-row-head flex items-start gap-2">
              {props.sourceLabel && props.number ? <span data-sj-number="" className="sj-options-row-num shrink-0">{props.number}</span> : null}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{props.prompt}{props.audioCue}{props.gradeBadge}</div>
            </div>
          ) : null}
          {props.hint}{props.materials}{props.children}
        </div>
      </SejongChoiceItemContext.Provider>
    )
  }

  if (ctxValue.isQuestionBox) {
    return (
      <SejongChoiceItemContext.Provider value={ctxValue}>
        <div data-sj-item={props.itemId} data-item-label={props.sourceLabel} data-item-continued={props.continuedFrom} data-sj-qbox="true" data-sj-has-media={props.media ? 'true' : undefined} className="sj-qbox flex flex-col sm:flex-row sm:items-start">
          {props.number ? <span data-sj-number="" className={hideInvented ? 'sr-only' : 'sj-qbox-num shrink-0'}>{props.number}</span> : null}
          {props.media ? <div data-sj-picture="" className="sj-qbox-media shrink-0">{props.media}</div> : null}
          <div data-sj-lines="" className="sj-qbox-body flex min-w-0 flex-1 flex-col">
            {props.prompt ? (
              <div className="sj-qbox-stem flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">{props.prompt}</div>{props.audioCue}{props.gradeBadge}
              </div>
            ) : props.gradeBadge || props.audioCue ? (
              <div className="flex flex-wrap items-center gap-2">{props.audioCue}{props.gradeBadge}</div>
            ) : null}
            {props.hint}{props.materials}{props.children}
          </div>
        </div>
      </SejongChoiceItemContext.Provider>
    )
  }

  if (ctxValue.isTextOptions || (ctxValue.hasMedia && !meta?.inSet && !meta?.inReviewSheet && meta?.blockAppearance !== 'sj-ox')) {
    return (
      <SejongChoiceItemContext.Provider value={ctxValue}>
        <div data-sj-item={props.itemId} data-item-label={props.sourceLabel} data-item-continued={props.continuedFrom} data-sj-text-options={ctxValue.isTextOptions ? 'true' : undefined} data-sj-has-media={props.media ? 'true' : undefined} className="sj-choice-row flex flex-col sm:flex-row sm:items-start">
          {props.number && (!ctxValue.isTextOptions || props.sourceLabel) && !hideInvented ? <span data-sj-number="" className="sj-choice-num shrink-0">{props.number}</span> : props.number ? <span className="sr-only">{props.number}</span> : null}
          {props.media ? <div data-sj-picture="" className="sj-choice-media shrink-0">{props.media}</div> : null}
          <div data-sj-lines="" className="sj-choice-body flex min-w-0 flex-1 flex-col">
            {props.prompt || props.audioCue || props.gradeBadge ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">{props.prompt}</div>{props.audioCue}{props.gradeBadge}
              </div>
            ) : null}
            {props.hint}{props.materials}{props.children}
          </div>
        </div>
      </SejongChoiceItemContext.Provider>
    )
  }

  if (meta?.inReviewSheet) {
    const parts = meta.item.prompt ? itemPromptParts(host, meta.choiceBlock, props.itemId, meta.item.prompt) : undefined
    const promptNode = meta.item.prompt ? (
      <div className="sj-review-prompt-wrap flex flex-col">
        {parts?.source !== undefined ? (
          <>
            {renderReviewPrompt(parts.source)}
            {parts.translated ? (
              <p lang={host.translationLang} className="sj-gloss sj-review-item-gloss text-pretty">
                {renderInlineEmphasis(parts.translated)}
              </p>
            ) : null}
          </>
        ) : (
          <div lang={parts?.explanationLang ? host.translationLang : undefined}>{renderReviewPrompt(meta.item.prompt)}</div>
        )}
      </div>
    ) : props.prompt
    return (
      <SejongChoiceItemContext.Provider value={ctxValue}>
        <div data-sj-item={props.itemId} data-item-label={props.sourceLabel} data-item-continued={props.continuedFrom} data-sj-review-item="true" data-sj-has-media={props.media ? 'true' : undefined} className="sj-review-item flex items-start">
          {props.number ? <span data-sj-number="" className="sj-review-item-num shrink-0">{props.number}</span> : null}
          <div className="sj-review-item-body flex min-w-0 flex-1 flex-col">
            <div data-sj-lines="" className="sj-review-item-top flex flex-col sm:flex-row sm:items-start">
              {props.media ? <div data-sj-picture="" className="sj-review-item-media shrink-0">{props.media}</div> : null}
              {promptNode || props.audioCue || props.gradeBadge ? (
                <div className="sj-review-item-stem flex min-w-0 flex-1 flex-wrap items-start justify-between gap-1">
                  <div className="min-w-0 flex-1">{promptNode}</div>
                  {props.audioCue}
                  {props.gradeBadge}
                </div>
              ) : null}
            </div>
            {props.hint}{props.materials}{props.children}
          </div>
        </div>
      </SejongChoiceItemContext.Provider>
    )
  }

  const nextProps = hideInvented && props.number ? { ...props, number: <span className="sr-only">{props.number}</span> } : props
  return (
    <SejongChoiceItemContext.Provider value={ctxValue}>
      {textbookQuestionStrategy.ItemFrame(nextProps)}
    </SejongChoiceItemContext.Provider>
  )
}

function SejongChoiceList({ groupProps, choiceLayout, children }: Parameters<QuestionPresentationStrategy['ChoiceList']>[0]): ReactNode {
  const ctx = useSejongChoiceItemContext()
  if (ctx.isChooseBoxes) return <SejongChooseBoxesList groupProps={groupProps}>{children}</SejongChooseBoxesList>
  if (ctx.isMapOptions) return <div {...groupProps} data-sj-items="" data-sj-map-pins="true" data-choice-layout="options-wrap" className="sj-map-pins flex flex-wrap items-center justify-center">{children}</div>
  if (ctx.isShortTextRow) return <div {...groupProps} data-sj-items="" data-sj-short-row="true" data-choice-layout="options-wrap" className="sj-short-row grid grid-cols-2 sm:grid-cols-4">{children}</div>
  if (ctx.isQuestionBox || ctx.isTextOptions) {
    return <div {...groupProps} data-sj-items="" data-sj-option-stack="true" data-choice-layout="options-stack" className="sj-option-stack flex flex-col">{children}</div>
  }
  return textbookQuestionStrategy.ChoiceList({ groupProps, choiceLayout, children })
}

function SejongChoiceOption(props: ChoiceOptionRenderProps): ReactNode {
  const ctx = useSejongChoiceItemContext()
  if (ctx.isMapOptions) {
    return (
      <span data-sj-map-pin={props.rawLabel?.trim()} className="sj-map-pin-slot inline-flex flex-col items-center">
        <BookChoiceButton compact disabled={props.disabled} selected={props.selected} correctMark={props.correctMark} ariaLabel={props.ariaLabel} onClick={props.onSelect}>
          <span>{props.label}</span>
        </BookChoiceButton>
      </span>
    )
  }
  if (props.rawLabel === '○' || props.rawLabel === '×') {
    return (
      <span className="inline-flex flex-col">
        <BookChoiceButton compact disabled={props.disabled} selected={props.selected} correctMark={props.correctMark} ariaLabel={props.ariaLabel} onClick={props.onSelect}>
          <span className="sj-ox-option inline-flex items-center">
            <span aria-hidden="true" className="sj-ox-box" data-checked={props.selected ? 'true' : undefined} />
            <span className="sj-ox-glyph">{props.label}</span>
          </span>
        </BookChoiceButton>
      </span>
    )
  }
  return textbookQuestionStrategy.ChoiceOption(props)
}

function SejongVisualOptionGrid({ groupProps, optionCount, children }: Parameters<QuestionPresentationStrategy['VisualOptionGrid']>[0]): ReactNode {
  const ctx = useSejongChoiceItemContext()
  if (ctx.isCutRow) {
    const colsClass = optionCount === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
    return (
      <div
        {...groupProps}
        data-sj-items=""
        data-sj-visual-cols={String(optionCount === 3 ? 3 : 4)}
        data-sj-options-row={ctx.isOptionsRow ? 'true' : undefined}
        data-choice-layout="image-grid"
        className={`sj-visual-row-4 grid w-full gap-3 ${colsClass}`}
      >
        {children}
      </div>
    )
  }
  return <div {...groupProps} data-sj-items="" data-choice-layout="image-grid" className="mx-auto grid w-full max-w-xl grid-cols-2 gap-2.5 px-2 sm:gap-4 sm:px-6">{children}</div>
}

function SejongVisualOptionCard(props: VisualOptionCardRenderProps): ReactNode {
  if (props.kind === 'chart') return textbookQuestionStrategy.VisualOptionCard(props)
  const ctx = useSejongChoiceItemContext()
  const { itemId, optionId, badge, caption, media, selected, disabled, correctMark, ariaLabel, onSelect } = props
  const isCut = isCutAssetId(ctx.optionAssetIds.get(optionId))
  const showCaption = Boolean(caption && (itemId?.endsWith('-cap') || ctx.isAnswerBox))
  const anchorId = itemId ? `option:${itemId}:${optionId}` : undefined
  const mark = correctMark === undefined ? null : <span className="mt-1 text-center"><BookCorrectMark label={correctMark} /></span>
  const endAnchorId = itemId ? `option-end:${itemId}:${optionId}` : undefined
  return (
    <div data-sj-item={optionId} data-sj-cut={isCut ? 'true' : undefined} data-sj-has-caption={showCaption ? 'true' : undefined} data-evidence-anchor={anchorId} className="sj-visual-option-wrap relative flex w-full flex-col">
      <button type="button" onClick={onSelect} disabled={disabled} aria-pressed={selected} aria-label={stripInlineEmphasis(ariaLabel)} data-choice-selected={selected ? '' : undefined} data-choice-correct-revealed={correctMark === undefined ? undefined : ''} className={`eb-image-card sj-visual-option-btn relative flex min-h-11 w-full items-start text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-75 ${selected ? 'eb-choice-selected' : ''}`}>
        <span aria-hidden="true" data-sj-number="" className="sj-visual-option-badge shrink-0">{badge}</span>
        <div className="sj-visual-option-inner flex min-w-0 flex-1 flex-col">
          <div data-sj-picture="" className="sj-visual-option-media flex min-w-0 flex-1 items-center justify-center overflow-hidden">{media}</div>
          {showCaption ? <span aria-hidden="true" data-sj-caption="" className="sj-visual-option-caption text-center">{renderInlineEmphasis(caption!)}</span> : null}
        </div>
        {selected ? (
          <span aria-hidden="true" className="eb-selected-check absolute top-1 right-1 z-10 inline-flex size-5 items-center justify-center rounded-full shadow-2xs">
            <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
          </span>
        ) : null}
      </button>
      {endAnchorId ? <span data-evidence-anchor={endAnchorId} className="pointer-events-none absolute top-1/2 right-0 h-4 w-px -translate-y-1/2 opacity-0" /> : null}
      {mark}
      {itemId ? <EvidenceMobileChips itemId={itemId} optionId={optionId} /> : null}
    </div>
  )
}

export function createSejongQuestionStrategy(): QuestionPresentationStrategy {
  return {
    ...textbookQuestionStrategy,
    id: 'sejong-question',
    BlockPrompt: SejongBlockPrompt,
    ItemFrame: SejongItemFrame,
    FillBody: SejongFillBody,
    FillItem: SejongFillItem,
    ChoiceList: SejongChoiceList,
    ChoiceOption: SejongChoiceOption,
    VisualOptionGrid: SejongVisualOptionGrid,
    VisualOptionCard: SejongVisualOptionCard,
  }
}
