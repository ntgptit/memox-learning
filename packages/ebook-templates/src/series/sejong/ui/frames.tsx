import { createContext, useContext, type ReactNode } from 'react'

import { stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import type { EbookBlock, EbookBlockFrame } from '../../../core/schema/index.ts'
import type { FrameRenderProps } from '../../../core/strategies/page-frames.tsx'
import { useSejongPageContext } from './page-frame.tsx'
import { isSejongFrameKind, sejongPartOfPageKind } from '../model/tokens.ts'

export const SejongPageBlocksContext = createContext<ReadonlyMap<string, EbookBlock>>(new Map())
export const SejongBlockAppearanceContext = createContext<string | undefined>(undefined)

export function useSejongPageBlocks(): ReadonlyMap<string, EbookBlock> { return useContext(SejongPageBlocksContext) }
export function useSejongBlockAppearance(): string | undefined { return useContext(SejongBlockAppearanceContext) }

export function frameAccessibleName(frame: EbookBlockFrame, blocks: readonly EbookBlock[]): string {
  if (frame.label !== undefined && frame.label.trim().length > 0) return stripInlineEmphasis(frame.label)
  const first = blocks[0]
  if (first?.kind === 'section-heading') return stripInlineEmphasis(first.payload.title)
  return frame.kind
}

function isPairedVocabAppearance(appearance: string | undefined): appearance is 'sj-vocab-rows' | 'sj-expression' {
  return appearance === 'sj-vocab-rows' || appearance === 'sj-expression'
}

export function isPracticeExercise(block: EbookBlock | undefined): boolean {
  return block?.kind === 'exercise-fill' || block?.kind === 'exercise-table'
}

export function renderPairedBlocks(blocks: readonly EbookBlock[], renderBlock: (block: EbookBlock) => ReactNode): ReactNode {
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

export function renderSejongFrameBlocks(blocks: readonly EbookBlock[], renderBlock: (block: EbookBlock) => ReactNode): ReactNode {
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
