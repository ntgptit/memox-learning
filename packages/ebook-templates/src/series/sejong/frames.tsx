import { createContext, useContext, type ReactNode } from 'react'

import { stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { EbookBlock, EbookBlockFrame } from '../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../core/strategies/contracts.ts'
import { groupFrameRuns, type FrameRenderProps } from '../../core/strategies/page-frames.tsx'
import { SejongGlossaryRuleSvg, SejongMagnifierIconSvg, SejongOpenerWhiteRuleSvg, SejongSheetFrameSvg, SejongTapeSvg } from './icons.tsx'
import { SejongRunningFooter, useSejongPageContext } from './page-frame.tsx'
import { isSejongFrameKind, isSejongPageKind, sejongPartOfPageKind } from './tokens.ts'
import { SejongBodyMapLayout, SejongBodyMapOverlay } from './wave3-body-map.tsx'
import { SejongOrderDecorator } from './wave3-order.tsx'

const SejongPageBlocksContext = createContext<ReadonlyMap<string, EbookBlock>>(new Map())
const SejongBlockAppearanceContext = createContext<string | undefined>(undefined)

export function useSejongPageBlocks(): ReadonlyMap<string, EbookBlock> { return useContext(SejongPageBlocksContext) }
export function useSejongBlockAppearance(): string | undefined { return useContext(SejongBlockAppearanceContext) }

function frameAccessibleName(frame: EbookBlockFrame, blocks: readonly EbookBlock[]): string {
  if (frame.label !== undefined && frame.label.trim().length > 0) return stripInlineEmphasis(frame.label)
  const first = blocks[0]
  if (first?.kind === 'section-heading') return stripInlineEmphasis(first.payload.title)
  return frame.kind
}

function isPairedVocabAppearance(appearance: string | undefined): appearance is 'sj-vocab-rows' | 'sj-expression' {
  return appearance === 'sj-vocab-rows' || appearance === 'sj-expression'
}

function isPracticeExercise(block: EbookBlock | undefined): boolean {
  return block?.kind === 'exercise-fill' || block?.kind === 'exercise-table'
}

function renderPairedBlocks(blocks: readonly EbookBlock[], renderBlock: (block: EbookBlock) => ReactNode): ReactNode {
  const out: ReactNode[] = []
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!
    const next = blocks[i + 1]
    if (block.kind === 'vocab-grid' && isPairedVocabAppearance(block.appearance) && next?.kind === 'example-box' && next.appearance === block.appearance) {
      out.push(
        <div key={`${block.blockId}~${next.blockId}`} data-sj-vocab-pair={block.appearance} data-sj-item="" className={`sj-vocab-pair sj-vocab-pair-${block.appearance}`}>
          {renderBlock(block)}
          {renderBlock(next)}
        </div>,
      )
      i += 1
      continue
    }
    if (block.kind === 'section-heading' && block.appearance === 'sj-practice-tab' && isPracticeExercise(next)) {
      out.push(
        <div key={`${block.blockId}~${next!.blockId}`} data-sj-practice-pair="" className="sj-practice-pair">
          {renderBlock(block)}
          {renderBlock(next!)}
        </div>,
      )
      i += 1
      continue
    }
    out.push(renderBlock(block))
  }
  return <>{out}</>
}

type FrameSegment =
  | { kind: 'full'; blocks: EbookBlock[] }
  | { kind: 'columns'; col1: EbookBlock[]; col2: EbookBlock[]; col3: EbookBlock[] }

function partitionFrameColumns(blocks: readonly EbookBlock[]): FrameSegment[] {
  const segments: FrameSegment[] = []
  for (const block of blocks) {
    const col = block.frame?.column
    if (col === undefined) {
      const last = segments.at(-1)
      if (last?.kind === 'full') last.blocks.push(block)
      else segments.push({ kind: 'full', blocks: [block] })
      continue
    }
    let last = segments.at(-1)
    if (last?.kind !== 'columns') {
      last = { kind: 'columns', col1: [], col2: [], col3: [] }
      segments.push(last)
    }
    if (col === 3) last.col3.push(block)
    else if (col === 2) last.col2.push(block)
    else last.col1.push(block)
  }
  return segments
}

function renderSejongFrameBlocks(blocks: readonly EbookBlock[], renderBlock: (block: EbookBlock) => ReactNode): ReactNode {
  if (!blocks.some((b) => b.frame?.column !== undefined)) return renderPairedBlocks(blocks, renderBlock)
  return (
    <>
      {partitionFrameColumns(blocks).map((seg, idx) => {
        if (seg.kind === 'full') {
          return <div key={`full-${String(idx)}`} className="sj-frame-full flex flex-col">{renderPairedBlocks(seg.blocks, renderBlock)}</div>
        }
        const hasThird = seg.col3.length > 0
        return (
          <div key={`cols-${String(idx)}`} data-frame-columns={hasThird ? '3' : ''} className={hasThird ? 'sj-frame-cols grid grid-cols-1 gap-4 sm:grid-cols-3' : 'sj-frame-cols grid grid-cols-1 gap-4 sm:grid-cols-2'}>
            <div data-frame-column="1" className="sj-frame-col flex min-w-0 flex-col">{renderPairedBlocks(seg.col1, renderBlock)}</div>
            <div data-frame-column="2" className="sj-frame-col flex min-w-0 flex-col">{renderPairedBlocks(seg.col2, renderBlock)}</div>
            {hasThird ? <div data-frame-column="3" className="sj-frame-col flex min-w-0 flex-col">{renderPairedBlocks(seg.col3, renderBlock)}</div> : null}
          </div>
        )
      })}
    </>
  )
}

export function SejongFrameGroup({ frame, ariaLabel, blocks, standaloneOverride, children }: FrameRenderProps & { standaloneOverride?: boolean }): ReactNode {
  const pageCtx = useSejongPageContext()
  const variant = isSejongFrameKind(frame.kind) ? frame.kind : 'default'
  const bandTone = variant === 'sj-band' ? (sejongPartOfPageKind(pageCtx.pageKind) === '02' ? 'part-2' : 'part-1') : undefined
  const isStandaloneTopicCard = standaloneOverride ?? (variant === 'sj-topic-card' && pageCtx.pageKind === 'vocab' && pageCtx.side === 'left')
  const cardRows = isStandaloneTopicCard
    ? Math.max(...[1, 2].map((c) => blocks.filter((b) => b.kind === 'vocab-grid' && b.frame?.column === c).length), 1)
    : undefined
  const isInstrRow = variant === 'sj-plain' && blocks.some((b) => b.appearance === 'sj-instruction')
  const isBodyMap = blocks.some((b) => b.appearance === 'sj-body-map')
  const isDualGrammar = variant === 'sj-grammar-card' && blocks.filter((b) => b.appearance === 'sj-meaning' || b.appearance === 'sj-form-table').length >= 3
  const taskKind = variant === 'sj-task-card'
    ? blocks.some((b) => b.kind === 'speaking-drill') ? 'speak' : blocks.some((b) => b.kind === 'exercise-write') ? 'write' : undefined
    : undefined
  const sectionEl = (
    <section
      role="group" aria-label={ariaLabel} data-frame-id={frame.frameId} data-frame-kind={frame.kind}
      data-frame-continued={frame.continued ? 'true' : undefined} data-sj-frame={variant} data-sj-band={bandTone}
      data-sj-role={isInstrRow ? 'instr-row' : undefined} data-sj-task-kind={taskKind}
      data-sj-body-map-frame={isBodyMap ? 'true' : undefined} data-sj-dual-grammar={isDualGrammar ? 'true' : undefined}
      data-sj-standalone-card={isStandaloneTopicCard ? 'true' : undefined}
      data-sj-card-rows={cardRows !== undefined ? String(cardRows) : undefined}
      className={variant === 'sj-band' ? `sj-frame sj-frame-sj-band sj-frame-sj-band-${bandTone} flex flex-row items-center sm:items-end` : `sj-frame sj-frame-${variant} relative flex flex-col`}
    >
      {isStandaloneTopicCard ? (
        <svg aria-hidden="true" className="sj-standalone-border-svg pointer-events-none absolute inset-0 z-[2] size-full overflow-visible" fill="none">
          <rect x="0" y="0" width="100%" height="100%" className="sj-standalone-border-rect" />
        </svg>
      ) : null}
      {children}
    </section>
  )
  if (!isStandaloneTopicCard) return sectionEl
  return (
    <div className="sj-card-wrap relative">
      <span aria-hidden="true" className="sj-card-hatch-shadow pointer-events-none" />
      {sectionEl}
    </div>
  )
}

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
