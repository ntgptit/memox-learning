import type { ReactNode } from 'react'

import type { EbookBlock } from '../../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../../core/strategies/contracts.ts'
import {
  createSplitAsidePageLayout,
  type DerivedFrame,
  type DerivedFrameRenderProps,
} from '../../../core/strategies/page-layout.tsx'

function isTipNote(block: EbookBlock): boolean {
  return block.kind === 'page-note' && block.payload.tone === 'tip' && block.region !== 'right-col'
}

/** A heading of a part of the recipe: level 3, or one that names its part after a bar ("읽기 10번 | 기출문제"). It takes the cap of the commentary column. */
export function isRecipeHeading(block: EbookBlock): boolean {
  return block.kind === 'section-heading' && block.region !== 'right-col' && (block.payload.level === 3 || block.payload.title.includes(' | '))
}

/** The print sets a tip and the example right after it on one recipe card. */
export function deriveRecipeFrames(blocks: readonly EbookBlock[]): DerivedFrame[] {
  const frames: DerivedFrame[] = []
  for (let idx = 0; idx < blocks.length - 1; idx += 1) {
    const next = blocks[idx + 1]!
    if (!isTipNote(blocks[idx]!) || next.kind !== 'example-box' || next.region === 'right-col') continue
    frames.push({ start: idx, length: 2 })
    idx += 1
  }
  return frames
}

function RecipeCard({ children }: DerivedFrameRenderProps): ReactNode {
  return (
    <div data-tr-recipe-group="" className="tr-recipe-card flex flex-col gap-4 rounded-3xl px-4 py-5 sm:px-7 sm:py-6">
      {children}
    </div>
  )
}

export const recipePageLayoutStrategy: PageLayoutStrategy = createSplitAsidePageLayout({
  classNames: {
    grid: 'eb-region-row grid gap-4 sm:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] sm:gap-6',
    asideBridge:
      "relative sm:after:pointer-events-none sm:after:absolute sm:after:top-full sm:after:left-0 sm:after:h-6 sm:after:border-l sm:after:border-[var(--tr-haeseol-line)] sm:after:content-['']",
    rail: 'tr-haeseol',
    railStart: 'tr-haeseol-start',
    railTitle: 'tr-haeseol-pill',
  },
  deriveFrames: deriveRecipeFrames,
  renderFrame: RecipeCard,
  headingTakesAsideCap: isRecipeHeading,
})
