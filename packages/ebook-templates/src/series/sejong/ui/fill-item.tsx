import type { CSSProperties, ReactNode } from 'react'

import { stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import type { ExerciseFillSegment } from '../../../core/schema/index.ts'
import type { FillItemRenderProps } from '../../../core/strategies/contracts.ts'
import { findFillItemMeta, isCutAssetId, useSejongFillContext } from './block-lookup.tsx'
import { renderSejongCharGridItem } from './char-grid.tsx'
import { useSejongPageBlocks } from './frames.tsx'
import { SEJONG_CHAR_GRID_SURFACE } from '../model/tokens.ts'

function computePictureCardBlankStyle(segments: readonly ExerciseFillSegment[] | undefined): {
  readonly style?: CSSProperties
  readonly afterGap?: 'word' | 'tight'
  readonly multiBlank?: boolean
} {
  if (!segments) return {}
  const blanks = segments.filter((s) => s.kind === 'blank' && s.given !== true)
  if (blanks.length === 0) return {}
  if (blanks.length > 1) return { multiBlank: true }
  const blankIdx = segments.findIndex((s) => s.kind === 'blank' && s.given !== true)
  const afterText = segments.slice(blankIdx + 1).map((s) => (s.kind === 'text' ? s.text : '')).join('')
  const afterHasWordSpace = /^\s/.test(afterText)
  const afterHasChars = stripInlineEmphasis(afterText).replace(/[.?!,\s]/g, '').length > 0
  const blankPt = !afterHasChars ? 64.2 : afterHasWordSpace ? 33.0 : 53.6
  return {
    style: { '--sj-pic-blank-pt': String(blankPt) } as CSSProperties,
    afterGap: afterHasWordSpace ? 'word' : 'tight',
  }
}

export function SejongFillItem(props: FillItemRenderProps): ReactNode {
  const fillCtx = useSejongFillContext()
  const pageBlocks = useSejongPageBlocks()
  const {
    appearance,
    itemId,
    isContext,
    isAllGiven,
    hasNumberedItems,
    hasSegmentsOrLines,
    hideNumber,
    number,
    prompt,
    hintHead,
    itemMedia,
    openSamples,
    renderInlineFlowBody,
    renderStandardBody,
    renderSingleBlank,
  } = props

  const meta = findFillItemMeta(pageBlocks, itemId)
  const isCut = isCutAssetId(meta?.assetId)
  const effectiveAppearance = appearance ?? fillCtx.appearance ?? fillCtx.setAppearance

  if (fillCtx.surface === SEJONG_CHAR_GRID_SURFACE && !isContext && hasSegmentsOrLines) {
    const cgNode = renderSejongCharGridItem(props, meta)
    if (cgNode !== null) return cgNode
  }

  if (appearance === 'sj-clock-table' && !isContext) {
    return (
      <div data-sj-item={itemId} data-sj-clock-item="true" className="sj-clock-item flex flex-col">
        {number ? <span className="sr-only">{number}</span> : null}
        <div className="sj-clock-head flex items-center justify-center tabular-nums">{prompt}</div>
        <div data-sj-lines="" className="sj-clock-cell flex items-center justify-center">
          {renderStandardBody()}
        </div>
        {openSamples}
      </div>
    )
  }

  if (appearance === 'sj-family-tree' && !isContext) {
    if (isAllGiven) {
      return (
        <div
          data-sj-item={itemId}
          data-sj-ft-node="given"
          data-given-item="true"
          data-sj-cut={isCut ? 'true' : undefined}
          className="sj-ft-node sj-ft-given-node flex flex-col items-center"
        >
          {itemMedia ? <div data-sj-picture="" className="sj-ft-picture">{itemMedia}</div> : null}
          <div className="sj-ft-given-label">{renderInlineFlowBody({ mediaPlacement: 'external' })}</div>
        </div>
      )
    }
    return (
      <div
        data-sj-item={itemId}
        data-sj-ft-node="question"
        data-sj-cut={isCut ? 'true' : undefined}
        className="sj-ft-node sj-ft-single relative flex flex-col items-center"
      >
        {hasSegmentsOrLines ? (
          <>
            {itemMedia ? <div data-sj-picture="" className="sj-ft-picture">{itemMedia}</div> : null}
            <div data-numbered-row={!hideNumber ? '' : undefined} className="sj-ft-answer-row flex items-baseline">
              {number}
              {renderInlineFlowBody({ mediaPlacement: 'external' })}
            </div>
            {openSamples}
          </>
        ) : (
          renderSingleBlank({ useEmUnits: false })
        )}
      </div>
    )
  }

  if (appearance === 'sj-picture-answer' && !isContext) {
    return (
      <div
        data-sj-item={itemId}
        data-sj-pa-item=""
        data-sj-cut={isCut ? 'true' : undefined}
        className="sj-pa-item relative flex flex-col items-center"
      >
        {hasSegmentsOrLines ? (
          <>
            {itemMedia ? <div data-sj-picture="" className="sj-pa-picture">{itemMedia}</div> : null}
            <div data-numbered-row={!hideNumber ? '' : undefined} className="sj-pa-answer-row flex items-baseline">
              {number}
              {renderInlineFlowBody({ mediaPlacement: 'external' })}
            </div>
            {openSamples}
          </>
        ) : (
          renderSingleBlank({ useEmUnits: false })
        )}
      </div>
    )
  }

  if (appearance === 'sj-gray-panel' && !isContext) {
    const showGpNum = !hideNumber && Boolean(meta?.item.sourceLabel)
    return (
      <div
        data-sj-item={itemId}
        data-sj-gp-card=""
        data-sj-cut={isCut ? 'true' : undefined}
        className="sj-gp-card flex min-w-0 flex-col items-center"
      >
        {prompt ? <div className="sj-gp-prompt w-full">{prompt}</div> : null}
        {itemMedia ? <div data-sj-picture="" className="sj-gp-picture w-full">{itemMedia}</div> : null}
        <div data-numbered-row={showGpNum ? '' : undefined} data-sj-lines="" className="sj-gp-row flex w-full items-baseline">
          {showGpNum ? number : null}
          <div className="flex min-w-0 flex-1 flex-col">
            {hasSegmentsOrLines ? renderInlineFlowBody({ mediaPlacement: 'external' }) : renderSingleBlank()}
            {openSamples}
          </div>
        </div>
      </div>
    )
  }

  if (appearance === 'sj-picture-cards' && !isContext) {
    const { style: picStyle, afterGap, multiBlank } = computePictureCardBlankStyle(meta?.segments)
    return (
      <div
        data-sj-item={itemId}
        data-sj-picture-card=""
        data-given-item={isAllGiven ? 'true' : undefined}
        data-sj-pic-after-gap={afterGap}
        data-sj-pic-multi={multiBlank ? 'true' : undefined}
        style={picStyle}
        className="sj-picture-card flex min-w-0 flex-col"
      >
        {itemMedia ? <div data-sj-picture="" className="sj-picture-card-media w-full overflow-hidden">{itemMedia}</div> : null}
        <div data-numbered-row={!hideNumber ? '' : undefined} data-sj-lines="" className="sj-picture-card-row flex items-baseline">
          {number}
          <div className="flex min-w-0 flex-1 flex-col">
            {prompt}
            {hasSegmentsOrLines ? renderInlineFlowBody({ mediaPlacement: 'external' }) : renderSingleBlank()}
            {openSamples}
          </div>
        </div>
      </div>
    )
  }

  if (isContext) {
    if (appearance === 'sj-gray-panel') {
      return (
        <div data-sj-item={itemId} data-fill-context="true" data-sj-gp-head="true" className="sj-gp-head flex items-center justify-center text-center">
          <div data-sj-lines="" className="min-w-0 flex-1">{renderStandardBody()}</div>
        </div>
      )
    }
    return (
      <div data-sj-item={itemId} data-fill-context="true" className="flex items-baseline gap-2 text-base leading-relaxed text-[var(--eb-ink)]">
        {hasNumberedItems ? <span aria-hidden="true" data-fill-context-spacer="" className="inline-block min-w-7 shrink-0" /> : null}
        <div data-sj-lines="" className="flex min-w-0 flex-1 flex-col gap-1">
          {prompt}
          {hintHead}
          {renderStandardBody()}
        </div>
      </div>
    )
  }

  if (appearance === 'sj-item-chips' && !isContext) {
    const showNum = !hideNumber && Boolean(meta?.item.sourceLabel)
    return (
      <div data-sj-item={itemId} data-sj-item-chips-row="true" data-sj-cut={isCut ? 'true' : undefined} className="sj-ic-row flex flex-col sm:flex-row sm:items-start">
        <div className="sj-ic-left flex shrink-0 items-start">
          {showNum ? number : number ? <span className="sr-only">{number}</span> : null}
          {itemMedia ? <div data-sj-picture="" className="sj-ic-media">{itemMedia}</div> : null}
        </div>
        <div data-sj-lines="" className="sj-ic-right flex min-w-0 flex-1 flex-col">
          {prompt}{hintHead}
          {hasSegmentsOrLines ? (itemMedia ? renderInlineFlowBody({ mediaPlacement: 'external' }) : renderStandardBody()) : renderSingleBlank()}
          {fillCtx.inlineWordBank ? <div data-sj-bank="" className="sj-ic-bank">{fillCtx.inlineWordBank}</div> : null}
          {openSamples}
        </div>
      </div>
    )
  }

  if (hasSegmentsOrLines) {
    const mediaAbove = props.mediaPlacement === 'above' && Boolean(itemMedia)
    const isOneColPicture = Boolean(itemMedia && !mediaAbove && fillCtx.columns === undefined && !fillCtx.inSet)
    const isBoxedItem = effectiveAppearance === 'sj-boxed-item'
    const hideInventedNum = !meta?.item.sourceLabel && (fillCtx.inSet || meta?.itemCount === 1)
    const showRowNum = !hideNumber && !hideInventedNum && (!isBoxedItem || Boolean(meta?.item.sourceLabel))
    return (
      <div
        data-sj-item={itemId}
        data-numbered-row={showRowNum ? '' : undefined}
        data-given-item={isAllGiven ? 'true' : undefined}
        data-sj-has-media={itemMedia ? 'true' : undefined}
        data-sj-media-above={mediaAbove ? 'true' : undefined}
        data-sj-has-bank={fillCtx.hasWordBank ? 'true' : undefined}
        data-sj-cut={isCut ? 'true' : undefined}
        data-sj-one-col-pic={isOneColPicture ? 'true' : undefined}
        data-sj-boxed-row={isBoxedItem ? 'true' : undefined}
        className="sj-fill-row flex items-baseline"
      >
        {showRowNum ? number : number ? <span className="sr-only">{number}</span> : null}
        {itemMedia && !mediaAbove ? <div data-sj-picture="" className="sj-fill-ext-media shrink-0">{itemMedia}</div> : null}
        <div data-sj-lines="" className="sj-fill-body-col flex min-w-0 flex-1 flex-col">
          {mediaAbove ? <div data-sj-picture="" className="sj-fill-above-media">{itemMedia}</div> : null}
          {prompt}
          {hintHead}
          {itemMedia ? renderInlineFlowBody({ mediaPlacement: 'external' }) : renderStandardBody()}
          {openSamples}
        </div>
      </div>
    )
  }

  return (
    <div data-sj-item={itemId} data-sj-single-blank="" data-sj-cut={isCut ? 'true' : undefined} className="sj-single-blank-wrap relative">
      {renderSingleBlank({ useEmUnits: false })}
    </div>
  )
}
