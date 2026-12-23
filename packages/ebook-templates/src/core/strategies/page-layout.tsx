import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../primitives/book-inline-text.tsx'
import type { EbookBlock } from '../schema/index.ts'
import { useStudyGuide } from '../study-guide/index.ts'
import { AsideContinuationProvider } from './aside-context.tsx'
import type { PageLayoutStrategy } from './contracts.ts'
import { createStackedPageLayout, DefaultFrameGroup, groupFrameRuns, type FrameRenderProps } from './page-frames.tsx'

export { createStackedPageLayout, DefaultFrameGroup, groupFrameRuns, type FrameRenderProps }

interface PairedRow {
  key: string
  mains: EbookBlock[]
  aside: EbookBlock[]
  recipeGroup?: boolean
  headerCapTitle?: string
}

interface ResolvedAsideRow {
  row: PairedRow
  rowContinues: boolean
  asideStates: Array<{ block: EbookBlock; isContinuation: boolean }>
}

function isTipNote(block: EbookBlock): boolean {
  return block.kind === 'page-note' && block.payload.tone === 'tip' && block.region !== 'right-col'
}

function isRecipeHeading(block: EbookBlock): boolean {
  return block.kind === 'section-heading' && block.region !== 'right-col' && (block.payload.level === 3 || block.payload.title.includes(' | '))
}

function isContinuationPassageBlock(block: EbookBlock): boolean {
  if (block.region === 'right-col') return false
  if (block.kind === 'reading-passage' || block.kind === 'dialogue' || block.kind === 'example-box') return true
  return block.kind === 'section-heading' && (block.payload.level ?? 2) >= 2
}

function blockHasPrompt(block: EbookBlock | undefined): boolean {
  if (block === undefined) return false
  if (
    block.kind === 'exercise-choice' ||
    block.kind === 'exercise-fill' ||
    block.kind === 'exercise-match' ||
    block.kind === 'exercise-order' ||
    block.kind === 'exercise-write' ||
    block.kind === 'exercise-table' ||
    block.kind === 'exercise-set'
  ) {
    return typeof block.payload.prompt === 'string' && block.payload.prompt.trim().length > 0
  }
  return false
}

function asideNoteInfo(block: EbookBlock): { isInfoNote: boolean; title?: string; explicitContinuation: boolean } {
  if (block.kind !== 'page-note') return { isInfoNote: false, explicitContinuation: false }
  if (block.payload.tone !== 'info') return { isInfoNote: false, explicitContinuation: false }
  const trimmed = block.payload.title?.trim()
  return {
    isInfoNote: true,
    title: trimmed && trimmed.length > 0 ? trimmed : undefined,
    explicitContinuation: block.payload.continuation === true,
  }
}

function pairAsideRows(
  blocks: readonly EbookBlock[],
  options: { alignHeadingWithAside: boolean; groupRecipeExample: boolean },
): PairedRow[] {
  const rows: PairedRow[] = []
  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx]!
    const last = rows.at(-1)
    if (block.region === 'right-col' && last !== undefined && last.mains[0]?.region !== 'right-col') {
      last.aside.push(block)
      continue
    }
    if (options.groupRecipeExample && isTipNote(block)) {
      const next = blocks[idx + 1]
      if (next !== undefined && next.kind === 'example-box' && next.region !== 'right-col') {
        rows.push({ key: block.blockId, mains: [block, next], aside: [], recipeGroup: true })
        idx += 1
        continue
      }
    }
    rows.push({ key: block.blockId, mains: [block], aside: [] })
  }

  if (!options.alignHeadingWithAside) return rows

  const aligned: PairedRow[] = []
  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx]!
    const next = rows[idx + 1]
    const prevHadAside =
      aligned.at(-1) !== undefined && (aligned.at(-1)!.aside.length > 0 || aligned.at(-1)!.headerCapTitle !== undefined)
    if (
      !prevHadAside &&
      row.aside.length === 0 &&
      row.mains.length === 1 &&
      isRecipeHeading(row.mains[0]!) &&
      next !== undefined &&
      next.aside.length > 0
    ) {
      const firstInfo = asideNoteInfo(next.aside[0]!)
      if (firstInfo.isInfoNote && firstInfo.title !== undefined && !firstInfo.explicitContinuation) {
        aligned.push({ ...row, headerCapTitle: firstInfo.title })
        continue
      }
    }
    aligned.push(row)
  }
  return aligned
}

function nextRowHasExplicitContinuationAside(resolved: readonly ResolvedAsideRow[], fromIdx: number): boolean {
  for (let cursor = fromIdx + 1; cursor < resolved.length; cursor += 1) {
    const entry = resolved[cursor]!
    if (entry.asideStates.length > 0) {
      const first = entry.asideStates[0]!
      return asideNoteInfo(first.block).explicitContinuation
    }
    if (entry.row.headerCapTitle !== undefined || entry.row.recipeGroup) return false
    if (!entry.row.mains.every(isContinuationPassageBlock)) return false
  }
  return false
}

export const stackedPageLayout: PageLayoutStrategy = createStackedPageLayout()

export function createSplitAsidePageLayout(options?: {
  gridClassName?: string
  asideBridgeClassName?: string
  alignHeadingWithAside?: boolean
  groupRecipeExample?: boolean
  recipeGroupClassName?: string
}): PageLayoutStrategy {
  const gridClassName =
    options?.gridClassName ?? 'eb-region-row grid gap-4 sm:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)] sm:gap-6'
  const asideBridgeClassName = options?.asideBridgeClassName ?? ''
  const alignHeadingWithAside = options?.alignHeadingWithAside === true
  const groupRecipeExample = options?.groupRecipeExample === true
  const recipeGroupClassName =
    options?.recipeGroupClassName ?? 'tr-recipe-card flex flex-col gap-4 rounded-3xl px-4 py-5 sm:px-7 sm:py-6'

  return {
    id: 'split-aside',
    Render: ({ blocks, renderBlock }): ReactNode => {
      const studyGuide = useStudyGuide()
      const collapseLockedAside = studyGuide.mode === 'after-check' && !studyGuide.anyUnlocked
      const rows = pairAsideRows(blocks, { alignHeadingWithAside, groupRecipeExample })
      let inRun = false
      let activeAsideTitle: string | undefined

      const resolved: ResolvedAsideRow[] = rows.map((row) => {
        if (row.headerCapTitle !== undefined) {
          inRun = true
          activeAsideTitle = row.headerCapTitle
          return { row, rowContinues: false, asideStates: [] }
        }
        if (row.aside.length === 0) {
          inRun = false
          activeAsideTitle = undefined
          return { row, rowContinues: false, asideStates: [] }
        }
        const rowContinues = inRun
        inRun = true
        const asideStates = row.aside.map((block) => {
          const info = asideNoteInfo(block)
          const isContinuation =
            info.isInfoNote &&
            (info.explicitContinuation || (info.title !== undefined && activeAsideTitle === info.title))
          if (info.isInfoNote) {
            if (info.title !== undefined) activeAsideTitle = info.title
            else if (!info.explicitContinuation) activeAsideTitle = undefined
          } else {
            activeAsideTitle = undefined
          }
          return { block, isContinuation }
        })
        return { row, rowContinues, asideStates }
      })

      return (
        <>
          {resolved.map(({ row, rowContinues, asideStates }, idx) => {
            if (row.headerCapTitle !== undefined) {
              if (collapseLockedAside) {
                return (
                  <div key={row.key} className="min-w-0">
                    {row.mains.map((block) => renderBlock(block))}
                  </div>
                )
              }
              const asideClassName = asideBridgeClassName
                ? `hidden min-w-0 flex-col sm:flex ${asideBridgeClassName}`
                : 'hidden min-w-0 flex-col sm:flex'
              return (
                <div
                  key={row.key}
                  data-region-row=""
                  data-region-header-cap="true"
                  className={gridClassName}
                >
                  <div className="min-w-0">{row.mains.map((block) => renderBlock(block))}</div>
                  <div
                    data-region-aside=""
                    data-aside-frame="start"
                    data-aside-bridge-next="true"
                    className={asideClassName}
                  >
                    <div
                      aria-hidden="true"
                      className="tr-haeseol tr-haeseol-start relative flex-1 border-l sm:rounded-tl-[20px] sm:border-t sm:pl-6"
                    >
                      <span className="tr-haeseol-pill inline-block rounded-[calc(0.5lh+0.125rem)] px-3 py-0.5 text-xs font-bold leading-4 sm:absolute sm:top-0 sm:left-5 sm:-translate-y-1/2">
                        {renderInlineEmphasis(row.headerCapTitle)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            }

            if (asideStates.length === 0) {
              if (row.recipeGroup) {
                return (
                  <div key={row.key} data-tr-recipe-group="" className={recipeGroupClassName}>
                    {row.mains.map((block) => renderBlock(block))}
                  </div>
                )
              }
              if (
                !collapseLockedAside &&
                row.mains.every(isContinuationPassageBlock) &&
                nextRowHasExplicitContinuationAside(resolved, idx)
              ) {
                const railClassName = asideBridgeClassName
                  ? `hidden min-w-0 flex-col sm:flex ${asideBridgeClassName}`
                  : 'hidden min-w-0 flex-col sm:flex'
                return (
                  <div
                    key={row.key}
                    data-region-row=""
                    data-region-continuation="true"
                    className={gridClassName}
                  >
                    <div className="flex min-w-0 flex-col gap-4">
                      {row.mains.map((block) => renderBlock(block))}
                    </div>
                    <div
                      data-region-aside=""
                      data-aside-frame="continuation"
                      data-aside-bridge-next="true"
                      className={railClassName}
                    >
                      <div aria-hidden="true" className="tr-haeseol flex-1 border-l sm:pl-6" />
                    </div>
                  </div>
                )
              }
              return row.mains.length === 1 ? renderBlock(row.mains[0]!) : (
                <div key={row.key} className="flex flex-col gap-4">
                  {row.mains.map((block) => renderBlock(block))}
                </div>
              )
            }

            const ownerBlock = row.mains.at(-1)
            const allInfoAside = asideStates.every(({ block }) => asideNoteInfo(block).isInfoNote)
            if (collapseLockedAside && allInfoAside) {
              const visibleLockedAsides = asideStates.filter(({ block }) => studyGuide.isPrimaryMaskedNote(block.blockId))
              return (
                <div key={row.key} data-region-collapsed-aside="true" className="flex flex-col gap-2">
                  <div className="flex min-w-0 flex-col gap-4">
                    {row.mains.map((block) => renderBlock(block))}
                  </div>
                  {visibleLockedAsides.map(({ block, isContinuation }) => (
                    <AsideContinuationProvider
                      key={block.blockId}
                      inAsideColumn={false}
                      isContinuation={isContinuation}
                      noteBlockId={block.blockId}
                      ownerBlockId={studyGuide.ownerBlockIdForNote(block.blockId)}
                    >
                      {renderBlock(block)}
                    </AsideContinuationProvider>
                  ))}
                </div>
              )
            }

            const prevWasHeaderCap = resolved[idx - 1]?.row.headerCapTitle !== undefined
            const nextFirst = resolved[idx + 1]?.asideStates[0]
            const bridgeToNext = nextFirst?.isContinuation === true
            const firstIsContinuation = asideStates[0]?.isContinuation === true
            const ownerHasBlockPrompt = blockHasPrompt(ownerBlock)
            const mobileCardClass = allInfoAside
              ? 'max-sm:gap-0 max-sm:rounded-2xl max-sm:border max-sm:border-[var(--eb-paper-edge)] max-sm:bg-[var(--eb-surface-soft)]/50 max-sm:p-4'
              : ''
            const asideClassName =
              bridgeToNext && asideBridgeClassName
                ? `flex min-w-0 flex-col gap-4 ${mobileCardClass} ${asideBridgeClassName}`
                : `flex min-w-0 flex-col gap-4 ${mobileCardClass}`

            return (
              <div
                key={row.key}
                data-region-row=""
                data-region-continuation={rowContinues ? 'true' : undefined}
                className={gridClassName}
              >
                <div className="flex min-w-0 flex-col gap-4">
                  {row.mains.map((block) => renderBlock(block))}
                </div>
                <div
                  data-region-aside=""
                  data-aside-frame={firstIsContinuation ? 'continuation' : 'start'}
                  data-aside-bridge-next={bridgeToNext ? 'true' : undefined}
                  className={asideClassName}
                >
                  {asideStates.map(({ block, isContinuation }, asideIdx) => (
                    <AsideContinuationProvider
                      key={block.blockId}
                      inAsideColumn
                      isContinuation={isContinuation}
                      noteBlockId={block.blockId}
                      ownerBlockId={studyGuide.ownerBlockIdForNote(block.blockId)}
                      ownerHasBlockPrompt={ownerHasBlockPrompt}
                      desktopCapAbove={prevWasHeaderCap && asideIdx === 0}
                    >
                      {renderBlock(block)}
                    </AsideContinuationProvider>
                  ))}
                </div>
              </div>
            )
          })}
        </>
      )
    },
  }
}

export const defaultSplitAsidePageLayout: PageLayoutStrategy = createSplitAsidePageLayout()
