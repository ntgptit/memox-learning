import type { ReactNode } from 'react'

import { AsideContinuationProvider } from '../primitives/aside-context.tsx'
import { renderInlineEmphasis } from '../primitives/book-inline-text.tsx'
import type { EbookBlock } from '../schema/index.ts'
import { useStudyGuide } from '../study-guide/index.ts'
import {
  asideNoteInfo,
  blockHasPrompt,
  isContinuationPassageBlock,
  nextRowHasExplicitContinuationAside,
  pairAsideRows,
  resolveAsideRows,
  type AsidePairingOptions,
  type DerivedFrame,
} from './aside-rows.ts'
import type { PageLayoutStrategy } from './contracts.ts'
import { createStackedPageLayout, DefaultFrameGroup, groupFrameRuns, type FrameRenderProps } from './page-frames.tsx'

export { createStackedPageLayout, DefaultFrameGroup, groupFrameRuns, type DerivedFrame, type FrameRenderProps }

/** The names a book gives the parts of the split layout that its own stylesheet draws; Core adds the layout classes. */
export interface SplitAsideClassNames {
  /** The row that holds the main column and the aside; replaces the grid of Core. */
  readonly grid?: string
  /** Added to an aside that the aside of the next row continues. */
  readonly asideBridge?: string
  /** The rail Core draws in the aside where no note stands: beside a heading that took the cap, and beside a passage the next note continues. */
  readonly rail?: string
  /** Added to the rail beside the heading, where a run of notes opens. */
  readonly railStart?: string
  /** The title of the note, printed on the rail beside the heading. */
  readonly railTitle?: string
}

export interface DerivedFrameRenderProps {
  readonly blocks: readonly EbookBlock[]
  readonly children: ReactNode
}

export interface SplitAsideLayoutOptions extends AsidePairingOptions {
  readonly classNames?: SplitAsideClassNames
  /** Draws a derived frame that has no aside; without it the blocks of the frame are stacked. */
  readonly renderFrame?: (props: DerivedFrameRenderProps) => ReactNode
}

const RAIL_COLUMN = 'hidden min-w-0 flex-col sm:flex'
const RAIL_START = 'relative flex-1 border-l sm:rounded-tl-[20px] sm:border-t sm:pl-6'
const RAIL_TITLE =
  'inline-block rounded-[calc(0.5lh+0.125rem)] px-3 py-0.5 text-xs font-bold leading-4 sm:absolute sm:top-0 sm:left-5 sm:-translate-y-1/2'
const RAIL_CONTINUED = 'flex-1 border-l sm:pl-6'

function joinNames(...names: ReadonlyArray<string | undefined>): string {
  return names.filter((name) => name !== undefined && name !== '').join(' ')
}

function StackedFrame({ children }: DerivedFrameRenderProps): ReactNode {
  return <div className="flex flex-col gap-4">{children}</div>
}

export const stackedPageLayout: PageLayoutStrategy = createStackedPageLayout()

export function createSplitAsidePageLayout(options?: SplitAsideLayoutOptions): PageLayoutStrategy {
  const names = options?.classNames
  const gridClassName = names?.grid ?? 'eb-region-row grid gap-4 sm:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)] sm:gap-6'
  const asideBridgeClassName = names?.asideBridge ?? ''
  const railColumnClassName = joinNames(RAIL_COLUMN, asideBridgeClassName)
  const railStartClassName = joinNames(names?.rail, names?.railStart, RAIL_START)
  const railTitleClassName = joinNames(names?.railTitle, RAIL_TITLE)
  const railContinuedClassName = joinNames(names?.rail, RAIL_CONTINUED)
  const Frame = options?.renderFrame ?? StackedFrame

  return {
    id: 'split-aside',
    Render: ({ blocks, renderBlock }): ReactNode => {
      const studyGuide = useStudyGuide()
      const collapseLockedAside = studyGuide.mode === 'after-check' && !studyGuide.anyUnlocked
      const resolved = resolveAsideRows(pairAsideRows(blocks, options ?? {}))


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
                    className={railColumnClassName}
                  >
                    <div aria-hidden="true" className={railStartClassName}>
                      <span className={railTitleClassName}>{renderInlineEmphasis(row.headerCapTitle)}</span>
                    </div>
                  </div>
                </div>
              )
            }

            if (asideStates.length === 0) {
              if (row.derivedFrame) {
                return (
                  <Frame key={row.key} blocks={row.mains}>
                    {row.mains.map((block) => renderBlock(block))}
                  </Frame>
                )
              }
              if (
                !collapseLockedAside &&
                row.mains.every(isContinuationPassageBlock) &&
                nextRowHasExplicitContinuationAside(resolved, idx)
              ) {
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
                      className={railColumnClassName}
                    >
                      <div aria-hidden="true" className={railContinuedClassName} />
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
