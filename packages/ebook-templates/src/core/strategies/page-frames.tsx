import type { ReactNode } from 'react'

import { stripInlineEmphasis } from '../primitives/book-inline-text.tsx'
import type { EbookBlock, EbookBlockFrame } from '../schema/index.ts'
import type { PageLayoutStrategy } from './contracts.ts'

export interface FrameRenderProps {
  frame: EbookBlockFrame
  ariaLabel: string
  blocks: readonly EbookBlock[]
  children: ReactNode
}

export type FrameRun =
  | { kind: 'single'; block: EbookBlock }
  | { kind: 'frame'; frame: EbookBlockFrame; blocks: EbookBlock[] }

export function groupFrameRuns(blocks: readonly EbookBlock[]): FrameRun[] {
  const runs: FrameRun[] = []
  for (const block of blocks) {
    if (block.frame === undefined) {
      runs.push({ kind: 'single', block })
      continue
    }
    const last = runs.at(-1)
    if (last?.kind === 'frame' && last.frame.frameId === block.frame.frameId) {
      last.blocks.push(block)
    } else {
      runs.push({ kind: 'frame', frame: block.frame, blocks: [block] })
    }
  }
  return runs
}

function frameAccessibleName(frame: EbookBlockFrame, blocks: readonly EbookBlock[]): string {
  if (frame.label !== undefined && frame.label.trim().length > 0) {
    return stripInlineEmphasis(frame.label)
  }
  const first = blocks[0]
  if (first?.kind === 'section-heading') {
    return stripInlineEmphasis(first.payload.title)
  }
  return frame.kind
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

export function renderFrameBlocks(blocks: readonly EbookBlock[], renderBlock: (block: EbookBlock) => ReactNode): ReactNode {
  const hasColumns = blocks.some((b) => b.frame?.column !== undefined)
  if (!hasColumns) return <>{blocks.map((block) => renderBlock(block))}</>
  const segments = partitionFrameColumns(blocks)
  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.kind === 'full') {
          return (
            <div key={`full-${String(idx)}`} className="flex flex-col gap-4">
              {seg.blocks.map((block) => renderBlock(block))}
            </div>
          )
        }
        const hasThird = seg.col3.length > 0
        return (
          <div
            key={`cols-${String(idx)}`}
            data-frame-columns={hasThird ? '3' : ''}
            className={
              hasThird
                ? 'grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5'
                : 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6'
            }
          >
            <div data-frame-column="1" className="flex min-w-0 flex-col gap-4">
              {seg.col1.map((block) => renderBlock(block))}
            </div>
            <div data-frame-column="2" className="flex min-w-0 flex-col gap-4">
              {seg.col2.map((block) => renderBlock(block))}
            </div>
            {hasThird ? (
              <div data-frame-column="3" className="flex min-w-0 flex-col gap-4">
                {seg.col3.map((block) => renderBlock(block))}
              </div>
            ) : null}
          </div>
        )
      })}
    </>
  )
}

export function DefaultFrameGroup({ frame, ariaLabel, children }: FrameRenderProps): ReactNode {
  return (
    <section
      role="group"
      aria-label={ariaLabel}
      data-frame-id={frame.frameId}
      data-frame-kind={frame.kind}
      data-frame-continued={frame.continued ? 'true' : undefined}
      className="eb-frame-group flex flex-col gap-4 rounded-2xl border border-[var(--eb-paper-edge)] bg-[var(--eb-surface-soft)]/35 p-4 sm:p-5"
    >
      {children}
    </section>
  )
}

export function createStackedPageLayout(options?: {
  renderFrame?: (props: FrameRenderProps) => ReactNode
}): PageLayoutStrategy {
  const FrameRenderer = options?.renderFrame ?? DefaultFrameGroup
  return {
    id: 'stacked',
    Render: ({ blocks, renderBlock }) => {
      if (!blocks.some((b) => b.frame !== undefined)) {
        return <>{blocks.map((block) => renderBlock(block))}</>
      }
      const runs = groupFrameRuns(blocks)
      return (
        <>
          {runs.map((run) => {
            if (run.kind === 'single') return renderBlock(run.block)
            const ariaLabel = frameAccessibleName(run.frame, run.blocks)
            return (
              <FrameRenderer key={run.frame.frameId} frame={run.frame} ariaLabel={ariaLabel} blocks={run.blocks}>
                {renderFrameBlocks(run.blocks, renderBlock)}
              </FrameRenderer>
            )
          })}
        </>
      )
    },
  }
}
