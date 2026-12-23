import { useState, type ReactNode } from 'react'

import { isExerciseBlock, type EbookBlock } from '../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../core/strategies/contracts.ts'
import { groupFrameRuns, renderFrameBlocks, type FrameRenderProps } from '../../core/strategies/page-frames.tsx'
import { KgiuPageKindContext } from './fill-prompt-helpers.tsx'
import {
  frameAccessibleLabel,
  KgiuFrameGroup,
  KgiuSharedExerciseLeadWrapper,
  renderAlignedCompareBlocks,
} from './page-layout-helpers.tsx'
import { KgiuContinuedFirstContext, KgiuSharedExerciseTranslationContext } from './question-strategy.tsx'
import { KgiuDrillTipContext, KgiuTipBubble } from './speaking-drill.tsx'

export function createKgiuPageLayout(options?: {
  id?: string
  renderFrame?: (props: FrameRenderProps) => ReactNode
  hideExerciseTranslationsByDefault?: boolean
  alignedCompareTable?: boolean
  singleCompareWhiteCard?: boolean
}): PageLayoutStrategy {
  const FrameRenderer = options?.renderFrame ?? KgiuFrameGroup
  const hideByDefault = options?.hideExerciseTranslationsByDefault === true
  const alignedCompareTable = options?.alignedCompareTable === true
  const singleCompareWhiteCard = options?.singleCompareWhiteCard === true

  return {
    id: options?.id ?? 'kgiu-stacked-with-drill-tips',
    Render: ({ page, blocks, renderBlock }) => {
      const [revealedByExerciseId, setRevealedByExerciseId] = useState<Record<string, boolean>>({})
      const tipMap = new Map<string, Extract<EbookBlock, { kind: 'glossary-box' }>>()
      const noteTipMap = new Map<string, Extract<EbookBlock, { kind: 'glossary-box' }>>()
      const consumedTipIds = new Set<string>()
      for (let i = 0; i < blocks.length - 1; i += 1) {
        const curr = blocks[i]!
        const next = blocks[i + 1]!
        const isTipGlossary = next.kind === 'glossary-box' && (next.payload.title ?? '').trim().toLowerCase() === 'tip'
        if (!isTipGlossary) continue
        if (curr.kind === 'speaking-drill') {
          tipMap.set(curr.blockId, next)
          consumedTipIds.add(next.blockId)
        } else if (curr.kind === 'example-box' && curr.frame?.kind === 'note' && next.frame?.frameId === curr.frame.frameId) {
          noteTipMap.set(curr.blockId, next)
          consumedTipIds.add(next.blockId)
        }
      }
      const visibleBlocks = consumedTipIds.size > 0 ? blocks.filter((b) => !consumedTipIds.has(b.blockId)) : blocks

      const firstContinuedBlockIds = new Set<string>()
      const seenContinuedFrames = new Set<string>()
      for (const blk of visibleBlocks) {
        if (blk.frame?.continued === true && isExerciseBlock(blk) && !seenContinuedFrames.has(blk.frame.frameId)) {
          seenContinuedFrames.add(blk.frame.frameId)
          firstContinuedBlockIds.add(blk.blockId)
        }
      }

      const leadBindingByBlockId = new Map<string, { ownerKey: string; showOwnToggle: boolean; groupBlocks: EbookBlock[] }>()
      const leadBlocksByExerciseId = new Map<string, EbookBlock[]>()
      if (hideByDefault) {
        let i = 0
        while (i < visibleBlocks.length) {
          const blk = visibleBlocks[i]!
          const inExerciseRegion =
            blk.frame?.kind === 'exercise' || page.pageKind === 'chapter-test' || page.pageKind === 'exercise'
          const isLead = inExerciseRegion && (blk.kind === 'reading-passage' || blk.kind === 'page-note')
          if (!isLead) {
            i += 1
            continue
          }
          const run: EbookBlock[] = [blk]
          let j = i + 1
          while (j < visibleBlocks.length) {
            const nextBlk = visibleBlocks[j]!
            if (nextBlk.frame?.frameId !== blk.frame?.frameId) break
            if (nextBlk.kind === 'reading-passage' || nextBlk.kind === 'page-note') {
              run.push(nextBlk)
              j += 1
              continue
            }
            break
          }
          let ownerExercise: EbookBlock | undefined
          for (let k = j; k < visibleBlocks.length; k += 1) {
            const cand = visibleBlocks[k]!
            if (cand.frame?.frameId !== blk.frame?.frameId) break
            if (isExerciseBlock(cand)) {
              ownerExercise = cand
              break
            }
          }
          if (ownerExercise) {
            const existing = leadBlocksByExerciseId.get(ownerExercise.blockId) ?? []
            existing.push(...run)
            leadBlocksByExerciseId.set(ownerExercise.blockId, existing)
            for (const member of run) {
              leadBindingByBlockId.set(member.blockId, {
                ownerKey: ownerExercise.blockId,
                showOwnToggle: false,
                groupBlocks: run,
              })
            }
          } else {
            const groupKey = run[0]!.blockId
            run.forEach((member, idx) => {
              leadBindingByBlockId.set(member.blockId, {
                ownerKey: groupKey,
                showOwnToggle: idx === 0,
                groupBlocks: run,
              })
            })
          }
          i = j
        }
      }

      const toggleExercise = (exerciseId: string) => {
        setRevealedByExerciseId((prev) => ({ ...prev, [exerciseId]: !prev[exerciseId] }))
      }

      const wrappedRenderBlock = (blk: EbookBlock): ReactNode => {
        const pairedNoteTip = noteTipMap.get(blk.blockId)
        if (pairedNoteTip !== undefined) {
          return (
            <div key={blk.blockId} data-note-example-with-tip="" className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
              <div className="min-w-0 flex-1">{renderBlock(blk)}</div>
              <div className="shrink-0">
                <KgiuTipBubble block={pairedNoteTip} />
              </div>
            </div>
          )
        }
        const binding = leadBindingByBlockId.get(blk.blockId)
        if (binding !== undefined) {
          return (
            <KgiuSharedExerciseLeadWrapper key={blk.blockId} ownerKey={binding.ownerKey} showOwnToggle={binding.showOwnToggle} groupBlocks={binding.groupBlocks}>
              {renderBlock(blk)}
            </KgiuSharedExerciseLeadWrapper>
          )
        }
        return renderBlock(blk)
      }

      const runs = groupFrameRuns(visibleBlocks)

      return (
        <KgiuPageKindContext.Provider value={page.pageKind}>
          <KgiuContinuedFirstContext.Provider value={firstContinuedBlockIds}>
          <KgiuSharedExerciseTranslationContext.Provider
            value={{
              revealedByExerciseId,
              toggleExercise,
              hasLeadBlock: (exerciseId) => (leadBlocksByExerciseId.get(exerciseId)?.length ?? 0) > 0,
            }}
          >
            <KgiuDrillTipContext.Provider value={tipMap}>
              {runs.map((run, runIdx) => {
                if (run.kind === 'single') return wrappedRenderBlock(run.block)
                const prevRun = runIdx > 0 ? runs[runIdx - 1] : undefined
                const nextRun = runIdx < runs.length - 1 ? runs[runIdx + 1] : undefined
                const joinedNextCompare =
                  alignedCompareTable && run.frame.kind === 'note' && nextRun?.kind === 'frame' && nextRun.frame.kind === 'compare'
                const joinedPrevNote =
                  alignedCompareTable && run.frame.kind === 'compare' && prevRun?.kind === 'frame' && prevRun.frame.kind === 'note'
                const ariaLabel = frameAccessibleLabel(run.frame, run.blocks)
                const alignedContent =
                  alignedCompareTable && run.frame.kind === 'compare'
                    ? renderAlignedCompareBlocks(run.blocks, wrappedRenderBlock)
                    : null
                const isSingleCompareCard =
                  singleCompareWhiteCard && run.frame.kind === 'compare' && !run.blocks.some((b) => b.frame?.column !== undefined)
                const body = alignedContent
                  ? alignedContent
                  : isSingleCompareCard
                    ? (() => {
                        const headBlocks = run.blocks.filter((b) => b.kind === 'section-heading' && b.appearance === 'label-compare')
                        const cardBlocks = run.blocks.filter((b) => !headBlocks.includes(b))
                        return (
                          <>
                            {headBlocks.map((b) => wrappedRenderBlock(b))}
                            {cardBlocks.length > 0 ? (
                              <div data-kgiu-compare-card="single" className="kgiu-beg-compare-card flex flex-col gap-4 rounded-md bg-[var(--eb-paper)] p-4 sm:p-6">
                                {cardBlocks.map((b) => wrappedRenderBlock(b))}
                              </div>
                            ) : null}
                          </>
                        )
                      })()
                    : renderFrameBlocks(run.blocks, wrappedRenderBlock)
                const rendered = (
                  <FrameRenderer key={run.frame.frameId} frame={run.frame} ariaLabel={ariaLabel} blocks={run.blocks}>
                    {body}
                  </FrameRenderer>
                )
                const isFirstExercise = runIdx === 0 && run.frame.kind === 'exercise'
                const isLastExercise = runIdx === runs.length - 1 && run.frame.kind === 'exercise'
                if (joinedNextCompare || joinedPrevNote || isFirstExercise || isLastExercise) {
                  return (
                    <div
                      key={run.frame.frameId}
                      data-kgiu-joined-note={joinedNextCompare ? 'next-compare' : undefined}
                      data-kgiu-joined-compare={joinedPrevNote ? 'prev-note' : undefined}
                      data-kgiu-first-exercise={isFirstExercise ? 'true' : undefined}
                      data-kgiu-last-exercise={isLastExercise ? 'true' : undefined}
                    >
                      {rendered}
                    </div>
                  )
                }
                return rendered
              })}
            </KgiuDrillTipContext.Provider>
          </KgiuSharedExerciseTranslationContext.Provider>
        </KgiuContinuedFirstContext.Provider>
        </KgiuPageKindContext.Provider>
      )
    },
  }
}

export const kgiuPageLayout: PageLayoutStrategy = createKgiuPageLayout()
