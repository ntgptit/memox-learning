import { Fragment, type ReactNode } from 'react'

import type { EbookBlock } from '../../../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../../../core/strategies/contracts.ts'
import { lookOf } from './look.ts'
import { TipFrame } from './notes.tsx'

type Depth = 0 | 1 | 2
type Shape = 'band' | 'step' | 'numbered' | 'grammar' | 'grammar-more' | 'tip' | 'vocab' | 'more-words' | 'exercise' | 'head' | 'block'

interface Placed {
  readonly key: string
  readonly blocks: readonly EbookBlock[]
  readonly depth: Depth
  readonly shape: Shape
}

function shapeOf(block: EbookBlock): Shape {
  if (block.appearance === 'grammar') return 'grammar-more'
  switch (block.kind) {
    case 'section-heading':
      if (block.appearance === 'exercise-number') return 'numbered'
      if ((block.payload.level ?? 2) === 3) return 'head'
      return block.payload.badge ? 'step' : 'band'
    case 'grammar-box':
      return 'grammar'
    case 'vocab-grid':
      return block.payload.title === undefined ? 'more-words' : 'vocab'
    case 'page-note':
      return block.payload.tone === 'tip' ? 'tip' : 'block'
    default:
      return block.kind.startsWith('exercise-') || block.kind === 'speaking-drill' ? 'exercise' : 'block'
  }
}

/** What the book prints inside the frame of the TIPS box above it. */
function belongsToTip(block: EbookBlock): boolean {
  if (block.kind === 'page-note') return block.payload.tone === 'tip' && block.payload.label === undefined
  if (block.kind === 'example-box') return block.payload.label === undefined && block.appearance === undefined
  return block.appearance === 'tip'
}

function numberOf(block: EbookBlock): string | undefined {
  if (block.kind === 'section-heading') return block.appearance === 'exercise-number' ? block.payload.badge : undefined
  return 'exerciseNumber' in block ? block.exerciseNumber : undefined
}

/** The book moves everything below a numbered instruction in by the width of the number. */
function placeBlocks(blocks: readonly EbookBlock[]): readonly Placed[] {
  const placed: Placed[] = []
  let depth: Depth = 0
  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx]
    if (block === undefined) continue
    const shape = shapeOf(block)
    const number = numberOf(block)
    if (number !== undefined) depth = number.startsWith('(') ? 2 : 1
    else if (shape === 'band' || shape === 'step' || shape === 'grammar' || shape === 'grammar-more' || shape === 'vocab' || shape === 'more-words' || shape === 'head') depth = 0
    if (shape === 'tip') {
      const inside = [block]
      for (let next = blocks[idx + 1]; next !== undefined && belongsToTip(next); next = blocks[idx + 1]) {
        inside.push(next)
        idx += 1
      }
      placed.push({ key: block.blockId, blocks: inside, depth: 0, shape })
      continue
    }
    placed.push({ key: block.blockId, blocks: [block], depth, shape })
  }
  return placed
}

/** Distances measured on the printed page, in pixels of the scan. */
function gapBetween(before: Shape | undefined, after: Shape, sameDepth: boolean): number {
  if (before === undefined) return 0
  if (after === 'more-words') return 11
  if (after === 'grammar-more') return 16
  if (before === 'numbered' && after !== 'numbered' && after !== 'exercise') return 10
  if (after === 'numbered' || after === 'exercise') return before === 'numbered' && !sameDepth ? 18 : before === 'band' || before === 'step' ? 38 : sameDepth ? 30 : 34
  if (before === 'band') return after === 'step' ? 51 : after === 'grammar' ? 40 : after === 'vocab' ? 68 : 36
  if (after === 'step' || after === 'band') return 56
  if (after === 'grammar') return 50
  if (after === 'vocab') return 64
  if (after === 'tip') return 44
  return 26
}

export const printedPageLayout: PageLayoutStrategy = {
  id: 'korean-general-book-4-page',
  Render: ({ page, blocks, renderBlock }): ReactNode => {
    const placed = placeBlocks(blocks)
    const opener = page.pageKind === 'chapter-opener'
    return (
      <div className="b4-flow">
        {placed.map((entry, idx) => {
          const before = placed[idx - 1]
          const { look, row, ends } = lookOf(entry.blocks[0]?.appearance)
          const gap = opener ? 0 : gapBetween(before?.shape, entry.shape, before?.depth === entry.depth)
          return (
            <div key={entry.key} data-b4-depth={entry.depth} data-b4-shape={entry.shape} data-b4-look={look} data-b4-rows={row} className="b4-place" style={{ '--b4-gap': gap, ...(row ? { '--b4-row': row } : {}), ...(ends ? { '--b4-ends': ends } : {}) } as React.CSSProperties}>
              {entry.shape === 'tip' ? (
                <TipFrame>
                  {entry.blocks.map((block) => (
                    <Fragment key={block.blockId}>{renderBlock(block)}</Fragment>
                  ))}
                </TipFrame>
              ) : (
                entry.blocks.map((block) => <Fragment key={block.blockId}>{renderBlock(block)}</Fragment>)
              )}
            </div>
          )
        })}
      </div>
    )
  },
}
