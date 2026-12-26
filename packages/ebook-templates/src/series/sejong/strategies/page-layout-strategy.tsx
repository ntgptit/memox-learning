import type { ReactNode } from 'react'

import type { EbookBlock } from '../../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../../core/strategies/contracts.ts'
import { groupFrameRuns } from '../../../core/strategies/page-frames.tsx'
import { isSejongPageKind } from '../model/tokens.ts'
import { frameAccessibleName, isPracticeExercise, renderPairedBlocks, renderSejongFrameBlocks, SejongBlockAppearanceContext, SejongFrameGroup, SejongPageBlocksContext } from '../ui/frames.tsx'
import { SejongGlossaryRuleSvg, SejongMagnifierIconSvg, SejongOpenerWhiteRuleSvg, SejongSheetFrameSvg, SejongTapeSvg } from '../ui/icons.tsx'
import { SejongRunningFooter, useSejongPageContext } from '../ui/page-frame.tsx'
import { SejongBodyMapLayout, SejongBodyMapOverlay } from '../ui/wave3-body-map.tsx'
import { SejongOrderDecorator } from '../ui/wave3-order.tsx'

export const sejongPageLayout: PageLayoutStrategy = {
  id: 'stacked',
  Render: ({ page, blocks, renderBlock: rawRenderBlock }) => {
    const pageCtx = useSejongPageContext()
    const bodyMapFrameIds = new Set(blocks.filter((b) => b.appearance === 'sj-body-map' && b.frame?.frameId).map((b) => b.frame!.frameId))
    const renderBlock = (block: EbookBlock): ReactNode => {
      const rendered = <SejongBlockAppearanceContext.Provider key={block.blockId} value={block.appearance}>{rawRenderBlock(block)}</SejongBlockAppearanceContext.Provider>
      if (block.kind === 'exercise-order' && (block.appearance === 'sj-order-pictures' || block.appearance === 'sj-order-words')) {
        return <SejongOrderDecorator key={block.blockId} block={block}>{rendered}</SejongOrderDecorator>
      }
      if (block.kind === 'illustration' && (block.appearance === 'sj-body-map' || (block.frame?.frameId !== undefined && bodyMapFrameIds.has(block.frame.frameId)))) {
        return <div key={block.blockId} data-sj-body-figure="true" className="sj-body-figure relative">{rendered}<SejongBodyMapOverlay /></div>
      }
      if (block.kind === 'exercise-fill' && block.payload.continuedPrompt === true) {
        return <div key={block.blockId} data-sj-continued-prompt="true" className="sj-continued-block">{rendered}</div>
      }
      if (block.kind === 'illustration' && !block.appearance && block.frame?.kind === 'sj-plain' && knownKind !== 'listening') {
        return <div key={block.blockId} data-sj-shared-media="true" className="sj-shared-media">{rendered}</div>
      }
      if (block.kind === 'glossary-box') {
        const gRows = Math.max(2, Math.ceil(block.payload.entries.length / 2))
        return (
          <div key={block.blockId} data-sj-glossary-wrap="" data-sj-glossary-rows={String(gRows)} className="sj-glossary-wrap relative">
            <SejongMagnifierIconSvg />
            <span aria-hidden="true" className="sj-glossary-rule pointer-events-none"><SejongGlossaryRuleSvg /></span>
            {rendered}
          </div>
        )
      }
      if (isOpener && block.kind === 'illustration' && block.appearance !== 'sj-mascot') {
        return <div key={block.blockId} data-sj-opener-picture="" className="sj-opener-picture relative">{rendered}</div>
      }
      if (knownKind === 'listening' && block.kind === 'illustration' && block.appearance === 'sj-photo-below') {
        return (
          <div key={block.blockId} data-sj-taped-photo="below" data-sj-photo-col={block.frame?.column ? String(block.frame.column) : undefined} className="sj-taped-photo-below relative">
            <SejongTapeSvg /><div className="sj-taped-photo-frame">{rendered}</div>
          </div>
        )
      }
      if (knownKind === 'listening' && block.kind === 'illustration' && !block.appearance) {
        return <div key={block.blockId} data-sj-taped-photo="" className="sj-taped-photo relative"><SejongTapeSvg /><div className="sj-taped-photo-frame">{rendered}</div></div>
      }
      return rendered
    }
    const blockMap = new Map(blocks.map((b) => [b.blockId, b]))
    const knownKind = isSejongPageKind(page.pageKind) ? page.pageKind : 'standard'
    const isOpener = knownKind === 'chapter-opener' || knownKind === 'unit-opener'
    const isReview = knownKind === 'review'
    const runs = blocks.some((b) => b.frame !== undefined) ? groupFrameRuns(blocks) : null
    const topicCardCount = runs ? runs.filter((r) => r.kind === 'frame' && r.frame.kind === 'sj-topic-card').length : 0
    const isMultiCardVocab = knownKind === 'vocab' && page.side === 'left'
    const isSplitRightVocab = knownKind === 'vocab' && page.side === 'right' && topicCardCount > 1

    const renderRun = (run: ReturnType<typeof groupFrameRuns>[number], standaloneOverride?: boolean): ReactNode => {
      if (run.kind === 'single') return renderBlock(run.block)
      const isBodyMapRun = run.blocks.some((b) => b.appearance === 'sj-body-map')
      return (
        <SejongFrameGroup key={run.frame.frameId} frame={run.frame} ariaLabel={frameAccessibleName(run.frame, run.blocks)} blocks={run.blocks} standaloneOverride={standaloneOverride}>
          {isBodyMapRun ? <SejongBodyMapLayout blocks={run.blocks} renderBlock={renderBlock} /> : renderSejongFrameBlocks(run.blocks, renderBlock)}
        </SejongFrameGroup>
      )
    }

    const renderBodyRuns = (list: ReturnType<typeof groupFrameRuns>): ReactNode => {
      const out: ReactNode[] = []
      for (let i = 0; i < list.length; i += 1) {
        const cur = list[i]!
        const next = list[i + 1]
        if (cur.kind === 'single' && cur.block.kind === 'section-heading' && cur.block.appearance === 'sj-practice-tab' && next?.kind === 'single' && isPracticeExercise(next.block)) {
          out.push(
            <div key={`${cur.block.blockId}~${next.block.blockId}`} data-sj-practice-pair="" className="sj-practice-pair">
              {renderBlock(cur.block)}
              {renderBlock(next.block)}
            </div>,
          )
          i += 1
          continue
        }
        out.push(renderRun(cur))
      }
      return <>{out}</>
    }

    const isReviewOpener = isOpener && blocks.some((b) => b.appearance === 'sj-review-title')
    if (isOpener || isReview) {
      return (
        <SejongPageBlocksContext.Provider value={blockMap}>
          {isOpener && !isReviewOpener ? <SejongOpenerWhiteRuleSvg /> : null}
          {runs ? renderBodyRuns(runs) : renderPairedBlocks(blocks, renderBlock)}
          {isReviewOpener ? <SejongRunningFooter pageLabel={pageCtx.pageLabel ?? ''} side={pageCtx.side} runningText={pageCtx.runningText} /> : null}
        </SejongPageBlocksContext.Provider>
      )
    }
    const leadingBand = runs?.[0]?.kind === 'frame' && runs[0].frame.kind === 'sj-band' ? runs[0] : null
    const bodyRuns = runs ? (leadingBand ? runs.slice(1) : runs) : null
    if (isMultiCardVocab) {
      return (
        <SejongPageBlocksContext.Provider value={blockMap}>
          {leadingBand ? renderRun(leadingBand) : null}
          <div className="sj-vocab-cards relative z-10 flex flex-col">{bodyRuns ? renderBodyRuns(bodyRuns) : renderPairedBlocks(blocks, renderBlock)}</div>
        </SejongPageBlocksContext.Provider>
      )
    }
    if (isSplitRightVocab && bodyRuns && bodyRuns.length > 1) {
      const topRuns = bodyRuns.slice(0, -1)
      const bottomRun = bodyRuns[bodyRuns.length - 1]!
      return (
        <SejongPageBlocksContext.Provider value={blockMap}>
          {leadingBand ? renderRun(leadingBand) : null}
          <div className="sj-vocab-cards sj-vocab-cards-split relative z-10 flex flex-col">
            {topRuns.map((r) => renderRun(r, true))}
            <div className="sj-sheet-wrap sj-sheet-wrap-split relative z-10 flex flex-1 flex-col">
              <span aria-hidden="true" className="sj-sheet-shadow pointer-events-none" />
              <div className="sj-sheet-card relative flex flex-1 flex-col">
                <SejongSheetFrameSvg />
                {renderRun(bottomRun, false)}
              </div>
            </div>
          </div>
        </SejongPageBlocksContext.Provider>
      )
    }

    return (
      <SejongPageBlocksContext.Provider value={blockMap}>
        {leadingBand ? renderRun(leadingBand) : null}
        <div className="sj-sheet-wrap relative z-10 flex flex-1 flex-col">
          <span aria-hidden="true" className="sj-sheet-shadow pointer-events-none" />
          <div className="sj-sheet-card relative flex flex-1 flex-col">
            <SejongSheetFrameSvg />
            {bodyRuns ? renderBodyRuns(bodyRuns) : renderPairedBlocks(blocks, renderBlock)}
          </div>
        </div>
      </SejongPageBlocksContext.Provider>
    )
  },
}
