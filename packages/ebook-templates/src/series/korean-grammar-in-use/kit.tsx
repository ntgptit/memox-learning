import { useContext, useState, type ReactNode } from 'react'

import { defineEbookKit } from '../../core/kit/builder.ts'
import { EbookHostOverrideProvider, useHost } from '../../core/kit/context.tsx'
import type { EbookCoreKit, EbookIllustrationGalleryItem, EbookOptionalCapabilities, EbookTemplateKit } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { isExerciseBlock, type EbookBlock } from '../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../core/strategies/contracts.ts'
import { defaultStrategies } from '../../core/strategies/defaults.tsx'
import { retryThenRevealBehavior } from '../../core/strategies/exercise-behavior.ts'
import { groupFrameRuns, renderFrameBlocks, type FrameRenderProps } from '../../core/strategies/page-frames.tsx'
import { kgiuDiscAudioStrategy } from './audio-disc.tsx'
import { KgiuCueTable } from './cue-table.tsx'
import { KgiuExerciseMatch } from './match-exercise.tsx'
import { KgiuDialogueBlock, KgiuExampleBox, KgiuLabeledDiagram } from './media-blocks.tsx'
import { createKgiuQuestionStrategy, KgiuContinuedFirstContext, KgiuSharedExerciseTranslationContext } from './question-strategy.tsx'
import { KgiuDrillTipContext, KgiuSpeakingDrill, KgiuTipBubble } from './speaking-drill.tsx'

export function shouldShowKgiuHeadingTranslation(
  translationLang: string | undefined,
  opts: { level?: number; appearance?: string },
): boolean {
  if (translationLang !== 'en') return true
  if (opts.appearance?.startsWith('label-')) return false
  if (opts.level === 2) return false
  return true
}

export function KgiuHeadingTranslation({
  translation,
  level,
  appearance,
  className = 'kgiu-translation-line text-pretty',
}: {
  translation?: string
  level?: number
  appearance?: string
  className?: string
}): ReactNode {
  const host = useHost()
  if (!translation) return null
  if (!shouldShowKgiuHeadingTranslation(host.translationLang, { level, appearance })) return null
  return (
    <p lang={host.translationLang} className={className}>
      {renderInlineEmphasis(translation)}
    </p>
  )
}

export function KgiuLessonBand({
  title,
  subtitle,
  translation,
  audioCue,
  bandClassName,
  badgeNode,
}: {
  title: string
  subtitle?: string
  translation?: string
  audioCue?: ReactNode
  bandClassName: string
  badgeNode?: ReactNode
}): ReactNode {
  const host = useHost()
  const showTr = Boolean(translation) && shouldShowKgiuHeadingTranslation(host.translationLang, { level: 2 })
  return (
    <div data-kgiu-heading="lesson" className="flex flex-col gap-2">
      <div data-kgiu-lesson-band="" className={`${bandClassName} flex flex-col justify-center gap-1`}>
        <div className="flex min-w-0 items-center gap-4">
          {badgeNode}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h2 className="kgiu-lesson-title min-w-0 text-balance font-extrabold leading-tight tracking-tight">
              {renderInlineEmphasis(title)}
            </h2>
            {subtitle ? <p className="text-sm opacity-90">{renderInlineEmphasis(subtitle)}</p> : null}
            {showTr && translation ? (
              <p lang={host.translationLang} className="kgiu-translation-line kgiu-band-tr text-pretty">
                {renderInlineEmphasis(translation)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      {audioCue ? <div className="kgiu-band-audio flex justify-end">{audioCue}</div> : null}
    </div>
  )
}

export function KgiuImagePlaceholder({
  alt,
  aspect = '4 / 3',
  assetId,
}: {
  alt: string
  aspect?: string
  assetId?: string
}): ReactNode {
  const host = useHost()
  const meta = assetId ? host.resolveMediaMeta?.(assetId) : undefined
  const resolvedAspect =
    meta?.width && meta?.height ? `${String(meta.width)} / ${String(meta.height)}` : aspect
  const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
  const resolvedAlt = useMetaAlt ? meta!.alt! : (alt || meta?.alt || '')
  const isPortrait = meta?.width !== undefined && meta?.height !== undefined && meta.height > meta.width
  const widthLimit = isPortrait ? 'max-w-xs' : 'kgiu-illustration-max'
  return (
    <div
      role="img"
      aria-label={stripInlineEmphasis(resolvedAlt)}
      lang={useMetaAlt ? host.translationLang : undefined}
      data-media-slot={assetId}
      style={{ aspectRatio: resolvedAspect }}
      className={`kgiu-img-placeholder mx-auto flex min-h-24 w-full ${widthLimit} flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed p-3 text-center`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-8 shrink-0 opacity-50"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
      </svg>
      {resolvedAlt ? <span data-slot="placeholder-label" className="line-clamp-4 max-w-prose text-pretty text-xs leading-relaxed">{renderInlineEmphasis(resolvedAlt)}</span> : null}
    </div>
  )
}

export function KgiuFrameGroup({ frame, ariaLabel, children }: FrameRenderProps): ReactNode {
  const kindClass =
    frame.kind === 'exercise'
      ? 'kgiu-frame-exercise gap-6 px-4 py-6 sm:px-8 sm:py-8'
      : frame.kind === 'note'
        ? 'kgiu-frame-note gap-4 rounded-lg border p-4 sm:p-6'
        : frame.kind === 'compare'
          ? 'kgiu-frame-compare gap-6 rounded-lg border p-4 sm:p-6'
          : 'gap-4 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-surface-soft)]/50 p-4 sm:p-6'
  return (
    <section
      role="group"
      aria-label={ariaLabel}
      data-frame-id={frame.frameId}
      data-frame-kind={frame.kind}
      data-frame-continued={frame.continued ? 'true' : undefined}
      className={`kgiu-frame flex flex-col ${kindClass}`}
    >
      {children}
    </section>
  )
}

function hasNonEchoTranslation(
  source: string | undefined,
  translated: string | undefined,
): boolean {
  if (!translated || !translated.trim()) return false
  if (source && translated.trim() === source.trim()) return false
  return true
}

function leadBlockHasTranslation(
  blk: EbookBlock,
  translations: Readonly<Record<string, string | undefined>>,
): boolean {
  if (blk.kind === 'page-note') {
    return (
      hasNonEchoTranslation(blk.payload.body, translations[`note:${blk.blockId}`]) ||
      hasNonEchoTranslation(blk.payload.title, translations[`block:${blk.blockId}`])
    )
  }
  if (blk.kind === 'reading-passage') {
    if (hasNonEchoTranslation(blk.payload.title, translations[`block:${blk.blockId}`])) return true
    return blk.payload.paragraphs.some((p) => hasNonEchoTranslation(p.text, translations[`line:${p.lineId}`]))
  }
  return false
}

function KgiuSharedExerciseLeadWrapper({
  ownerKey,
  showOwnToggle,
  groupBlocks,
  children,
}: {
  ownerKey: string
  showOwnToggle: boolean
  groupBlocks: readonly EbookBlock[]
  children: ReactNode
}): ReactNode {
  const host = useHost()
  const shared = useContext(KgiuSharedExerciseTranslationContext)
  const revealed = shared?.revealedByExerciseId[ownerKey] === true
  const effectiveShow = host.showTranslation && revealed
  const hasAny = showOwnToggle && groupBlocks.some((b) => leadBlockHasTranslation(b, host.translations))
  return (
    <div className="flex flex-col gap-2">
      {showOwnToggle && host.showTranslation && hasAny ? (
        <div className="flex justify-end">
          <button
            type="button"
            lang={host.uiLang}
            data-slot="row"
            data-kgiu-tr-toggle={ownerKey}
            aria-pressed={revealed}
            onClick={() => shared?.toggleExercise(ownerKey)}
            className="kgiu-ex-tr-toggle inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-9"
          >
            {host.t('ebook.exercise.showTranslation')}
          </button>
        </div>
      ) : null}
      <EbookHostOverrideProvider host={{ ...host, showTranslation: effectiveShow }}>
        {children}
      </EbookHostOverrideProvider>
    </div>
  )
}

function splitCompareColumnRows(colBlocks: readonly EbookBlock[]): {
  header?: EbookBlock
  rows: EbookBlock[][]
} {
  let startIdx = 0
  let header: EbookBlock | undefined
  if (colBlocks[0]?.kind === 'section-heading' && colBlocks[0].appearance === 'column') {
    header = colBlocks[0]
    startIdx = 1
  }
  const rows: EbookBlock[][] = []
  for (let i = startIdx; i < colBlocks.length; i += 1) {
    const blk = colBlocks[i]!
    const isNumberedMarker =
      blk.kind === 'page-note' &&
      typeof blk.payload.marker === 'string' &&
      /^\(\d+\)$/.test(blk.payload.marker.trim())
    if (isNumberedMarker || rows.length === 0) {
      rows.push([blk])
    } else {
      rows[rows.length - 1]!.push(blk)
    }
  }
  return { header, rows }
}

function renderAlignedCompareBlocks(
  blocks: readonly EbookBlock[],
  renderBlock: (blk: EbookBlock) => ReactNode,
): ReactNode | null {
  const fullBefore: EbookBlock[] = []
  const col1: EbookBlock[] = []
  const col2: EbookBlock[] = []
  const fullAfter: EbookBlock[] = []
  let seenCol = false
  for (const blk of blocks) {
    if (blk.frame?.column === 1) {
      seenCol = true
      col1.push(blk)
    } else if (blk.frame?.column === 2) {
      seenCol = true
      col2.push(blk)
    } else if (!seenCol) {
      fullBefore.push(blk)
    } else {
      fullAfter.push(blk)
    }
  }
  if (col1.length === 0 || col2.length === 0) return null
  const split1 = splitCompareColumnRows(col1)
  const split2 = splitCompareColumnRows(col2)
  if (split1.rows.length === 0 || split1.rows.length !== split2.rows.length) return null

  const hasHeaders = Boolean(split1.header || split2.header)
  const rowOffset = hasHeaders ? 2 : 1
  const rowCount = split1.rows.length

  return (
    <>
      {fullBefore.length > 0 ? (
        <div className="flex flex-col gap-3">{fullBefore.map((b) => renderBlock(b))}</div>
      ) : null}
      <div data-kgiu-compare-table="aligned" className="kgiu-compare-table overflow-hidden rounded-lg border bg-[var(--eb-paper)]">
        <div className="kgiu-compare-grid">
          {hasHeaders ? (
            <div
              data-cmp-col="1"
              data-cmp-row="1"
              data-cmp-kind="head"
              style={{ '--cmp-col': 1, '--cmp-row': 1 } as React.CSSProperties}
              className="kgiu-compare-cell kgiu-compare-head-cell"
            >
              {split1.header ? renderBlock(split1.header) : null}
            </div>
          ) : null}
          {split1.rows.map((rowBlocks, rIdx) => (
            <div
              key={`c1-r${String(rIdx)}`}
              data-cmp-col="1"
              data-cmp-row={String(rIdx + rowOffset)}
              data-cmp-item={String(rIdx + 1)}
              data-cmp-last={rIdx === rowCount - 1 ? 'true' : undefined}
              style={{ '--cmp-col': 1, '--cmp-row': rIdx + rowOffset } as React.CSSProperties}
              className="kgiu-compare-cell kgiu-compare-body-cell flex min-w-0 flex-col gap-3 p-4"
            >
              {rowBlocks.map((b) => renderBlock(b))}
            </div>
          ))}
          {hasHeaders ? (
            <div
              data-cmp-col="2"
              data-cmp-row="1"
              data-cmp-kind="head"
              style={{ '--cmp-col': 2, '--cmp-row': 1 } as React.CSSProperties}
              className="kgiu-compare-cell kgiu-compare-head-cell"
            >
              {split2.header ? renderBlock(split2.header) : null}
            </div>
          ) : null}
          {split2.rows.map((rowBlocks, rIdx) => (
            <div
              key={`c2-r${String(rIdx)}`}
              data-cmp-col="2"
              data-cmp-row={String(rIdx + rowOffset)}
              data-cmp-item={String(rIdx + 1)}
              data-cmp-last={rIdx === rowCount - 1 ? 'true' : undefined}
              style={{ '--cmp-col': 2, '--cmp-row': rIdx + rowOffset } as React.CSSProperties}
              className="kgiu-compare-cell kgiu-compare-body-cell flex min-w-0 flex-col gap-3 p-4"
            >
              {rowBlocks.map((b) => renderBlock(b))}
            </div>
          ))}
        </div>
      </div>
      {fullAfter.length > 0 ? (
        <div className="flex flex-col gap-3">{fullAfter.map((b) => renderBlock(b))}</div>
      ) : null}
    </>
  )
}

function frameAccessibleLabel(frame: { kind: string; label?: string }, blocks: readonly EbookBlock[]): string {
  if (frame.label && frame.label.trim().length > 0) return stripInlineEmphasis(frame.label)
  const first = blocks[0]
  if (first?.kind === 'section-heading') return stripInlineEmphasis(first.payload.title)
  return frame.kind
}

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
        const isTipGlossary =
          next.kind === 'glossary-box' && (next.payload.title ?? '').trim().toLowerCase() === 'tip'
        if (!isTipGlossary) continue
        if (curr.kind === 'speaking-drill') {
          tipMap.set(curr.blockId, next)
          consumedTipIds.add(next.blockId)
        } else if (
          curr.kind === 'example-box' &&
          curr.frame?.kind === 'note' &&
          next.frame?.frameId === curr.frame.frameId
        ) {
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
            <div
              key={blk.blockId}
              data-note-example-with-tip=""
              className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4"
            >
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
            <KgiuSharedExerciseLeadWrapper
              key={blk.blockId}
              ownerKey={binding.ownerKey}
              showOwnToggle={binding.showOwnToggle}
              groupBlocks={binding.groupBlocks}
            >
              {renderBlock(blk)}
            </KgiuSharedExerciseLeadWrapper>
          )
        }
        return renderBlock(blk)
      }

      const runs = groupFrameRuns(visibleBlocks)

      return (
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
                  alignedCompareTable &&
                  run.frame.kind === 'note' &&
                  nextRun?.kind === 'frame' &&
                  nextRun.frame.kind === 'compare'
                const joinedPrevNote =
                  alignedCompareTable &&
                  run.frame.kind === 'compare' &&
                  prevRun?.kind === 'frame' &&
                  prevRun.frame.kind === 'note'
                const ariaLabel = frameAccessibleLabel(run.frame, run.blocks)
                const alignedContent =
                  alignedCompareTable && run.frame.kind === 'compare'
                    ? renderAlignedCompareBlocks(run.blocks, wrappedRenderBlock)
                    : null
                const isSingleCompareCard =
                  singleCompareWhiteCard &&
                  run.frame.kind === 'compare' &&
                  !run.blocks.some((b) => b.frame?.column !== undefined)
                const body = alignedContent
                  ? alignedContent
                  : isSingleCompareCard
                    ? (() => {
                        const headBlocks = run.blocks.filter(
                          (b) => b.kind === 'section-heading' && b.appearance === 'label-compare',
                        )
                        const cardBlocks = run.blocks.filter((b) => !headBlocks.includes(b))
                        return (
                          <>
                            {headBlocks.map((b) => wrappedRenderBlock(b))}
                            {cardBlocks.length > 0 ? (
                              <div
                                data-kgiu-compare-card="single"
                                className="kgiu-beg-compare-card flex flex-col gap-4 rounded-md bg-[var(--eb-paper)] p-4 sm:p-6"
                              >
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
      )
    },
  }
}

export const kgiuPageLayout: PageLayoutStrategy = createKgiuPageLayout()

function KgiuIllustrationGallery({
  items,
  columns,
  appearance,
}: {
  items: readonly EbookIllustrationGalleryItem[]
  columns?: 2 | 3
  appearance?: string
}): ReactNode {
  const host = useHost()
  if (appearance === 'sequence-4') {
    return (
      <div
        data-appearance="sequence-4"
        className="kgiu-seq-4 rounded-xl border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-3 sm:p-4"
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {items.map((item, idx) => {
            const rawCaption = (item.caption ?? '').trim()
            const isNumericCaption = /^\(?\d+\)?$/.test(rawCaption)
            const cornerLabel = isNumericCaption ? rawCaption : `(${String(idx + 1)})`
            return (
              <div key={item.itemId} className="kgiu-seq-4-cell relative flex flex-col gap-1.5">
                <span className="kgiu-seq-4-num absolute top-1.5 left-1.5 z-10 inline-flex min-w-6 items-center justify-center rounded-full bg-[var(--eb-paper)]/95 px-1.5 py-0.5 font-sans text-xs font-extrabold tabular-nums shadow-2xs">
                  {cornerLabel}
                </span>
                {idx > 0 && idx % 4 !== 0 ? (
                  <span aria-hidden="true" className="kgiu-seq-4-arrow hidden font-sans text-sm font-bold sm:inline">
                    →
                  </span>
                ) : null}
                {item.src ? (
                  <img
                    src={item.src}
                    alt={stripInlineEmphasis(item.alt)}
                    className="aspect-4/3 w-full rounded-lg object-contain"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={stripInlineEmphasis(item.alt)}
                    lang={host.showTranslation ? host.translationLang : undefined}
                    className="kgiu-img-placeholder flex aspect-4/3 w-full items-center justify-center rounded-lg border border-dashed p-2 text-center text-xs"
                  >
                    {renderInlineEmphasis(item.alt)}
                  </div>
                )}
                {item.caption && !isNumericCaption ? (
                  <p className="text-center text-xs text-[var(--eb-ink-muted)]">{renderInlineEmphasis(item.caption)}</p>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    )
  }
  const isCompactGrid = appearance === 'grid-4' || appearance === 'grid-5' || appearance === 'grid-6'
  const gridCols =
    appearance === 'grid-4'
      ? 'grid-cols-2 sm:grid-cols-4'
      : appearance === 'grid-5'
        ? 'grid-cols-2 sm:grid-cols-5'
        : appearance === 'grid-6'
          ? 'grid-cols-2 sm:grid-cols-6'
          : columns === 3
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-1 sm:grid-cols-2'
  return (
    <div data-appearance={appearance} className={`grid ${isCompactGrid ? 'gap-3' : 'gap-4'} ${gridCols}`}>
      {items.map((item) => (
        <figure key={item.itemId} className="flex flex-col items-center gap-1.5">
          {item.src ? (
            <img
              src={item.src}
              alt={stripInlineEmphasis(item.alt)}
              className={isCompactGrid ? 'max-h-36 w-full rounded-lg object-contain' : 'max-h-56 w-auto max-w-full rounded-lg object-contain'}
            />
          ) : (
            <KgiuImagePlaceholder alt={item.alt} aspect={isCompactGrid ? '1 / 1' : undefined} />
          )}
          {item.caption ? (
            <figcaption className="text-center text-pretty text-xs text-[var(--eb-ink-muted)]">
              {renderInlineEmphasis(item.caption)}
            </figcaption>
          ) : null}
        </figure>
      ))}
    </div>
  )
}

export const kgiuSeriesCoreKit: EbookCoreKit = {
  PageFrame: ({ pageLabel, pageKind, runningText, children }) => (
    <section
      data-object=""
      data-page-kind={pageKind}
      className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col gap-6 rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-6 sm:rounded-lg sm:border sm:px-8 sm:py-8 sm:shadow-xs"
    >
      <div className="flex flex-col gap-6">{children}</div>
      {pageLabel.length > 0 ? (
        <footer className="mt-2 flex items-center justify-between pt-3 text-xs text-[var(--eb-ink-muted)]">
          <span>{runningText ?? ''}</span>
          <span className="font-semibold tabular-nums">{pageLabel}</span>
        </footer>
      ) : null}
    </section>
  ),
  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => {
    const host = useHost()
    return (
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-3">
            {badge ? <span className="kgiu-chapter-badge rounded-full px-3 py-1 text-sm font-extrabold">{renderInlineEmphasis(badge)}</span> : null}
            <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{renderInlineEmphasis(title)}</h1>
          </div>
          {audioCue}
        </div>
        {subtitle ? <p className="text-base opacity-90">{renderInlineEmphasis(subtitle)}</p> : null}
        {translation ? (
          <p lang={host.translationLang} className="kgiu-translation-line text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        ) : null}
      </header>
    )
  },
  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'question') {
      return (
        <div data-kgiu-heading="question" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-question-heading text-pretty font-bold tracking-tight">
              {renderInlineEmphasis(title)}
            </h3>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }
    const Tag = level === 1 ? 'h1' : level === 3 ? 'h3' : 'h2'
    return (
      <div data-kgiu-heading={appearance ?? `level-${String(level)}`} className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            {badge ? <span className="kgiu-heading-badge inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-bold">{renderInlineEmphasis(badge)}</span> : null}
            <Tag className="text-balance text-xl font-bold tracking-tight">{renderInlineEmphasis(title)}</Tag>
          </div>
          {subtitle ? <p className="text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(subtitle)}</p> : null}
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
        {audioCue}
      </div>
    )
  },
  ExampleFrame: ({ label, variant, appearance, children }) => {
    const cleanLabel = label?.replace(/\s*·\s*Example\s*$/i, '')
    if (appearance === 'prose' || appearance === 'word-forms') {
      return (
        <div data-kgiu-example={appearance} className="flex flex-col gap-2">
          {children}
        </div>
      )
    }
    if (appearance === 'warmup') {
      return (
        <div data-kgiu-example="warmup" className="kgiu-warmup-box flex flex-col gap-4">
          {children}
        </div>
      )
    }
    if (appearance === 'formula') {
      return (
        <div data-kgiu-example="formula" className="kgiu-formula-box flex flex-col gap-2 rounded-lg border px-4 py-3 font-medium">
          {cleanLabel ? <span className="text-xs font-bold uppercase tracking-wide text-[var(--eb-ink-muted)]">{renderInlineEmphasis(cleanLabel)}</span> : null}
          {children}
        </div>
      )
    }
    if (variant === 'bogi') {
      return (
        <div data-kgiu-example="bogi" className="kgiu-bogi-box flex flex-col gap-2 rounded-lg border px-4 py-3">
          {cleanLabel ? (
            <span className="kgiu-bogi-pill inline-flex self-start rounded px-3 py-1 text-xs font-bold leading-none">
              {renderInlineEmphasis(cleanLabel)}
            </span>
          ) : null}
          <div className="flex flex-col gap-2">{children}</div>
        </div>
      )
    }
    return (
      <div
        data-kgiu-example={appearance ?? variant ?? 'default'}
        className="flex flex-col gap-2 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)]/80 px-4 py-3"
      >
        {cleanLabel ? <span className="text-xs font-bold text-[var(--eb-ink-muted)]">{renderInlineEmphasis(cleanLabel)}</span> : null}
        {children}
      </div>
    )
  },
  DialogueItem: ({ speaker, children, translation, translationLang, appearance }) => (
    <div data-kgiu-dialogue-item={appearance} className="grid grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1">
      <span className="kgiu-speaker">{renderInlineEmphasis(speaker)}</span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="text-pretty leading-relaxed">{children}</div>
        {translation ? (
          <p lang={translationLang} className="kgiu-translation-line text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        ) : null}
      </div>
    </div>
  ),
  VocabChip: ({ term, subtext, media, saved, onSelect }) => {
    const host = useHost()
    return (
      <button
        type="button"
        data-slot="row"
        onClick={onSelect}
        aria-pressed={saved}
        className="kgiu-vocab-row flex min-h-11 w-full cursor-pointer items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          {media}
          <strong className="shrink-0 font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(term)}</strong>
          {subtext ? (
            <span lang={host.translationLang} className="min-w-0 flex-1 text-pretty font-sans text-[var(--eb-ink-muted)]">
              {renderInlineEmphasis(subtext)}
            </span>
          ) : null}
        </span>
        {saved ? <span className="eb-accent-ink shrink-0 text-xs font-bold">✓</span> : null}
      </button>
    )
  },
  AnswerLine: ({ before, after, input }) => (
    <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-1 gap-y-1 leading-relaxed">
      {before ? <span>{renderInlineEmphasis(before)}</span> : null}
      {input}
      {after ? <span>{renderInlineEmphasis(after)}</span> : null}
    </span>
  ),
  ItemNumber: ({ value, sourceLabel }) => {
    const display =
      sourceLabel !== undefined
        ? sourceLabel
        : typeof value === 'number'
          ? `(${String(value)})`
          : String(value)
    return (
      <span className="kgiu-item-num inline-flex shrink-0 items-baseline tabular-nums">
        {renderInlineEmphasis(display)}
      </span>
    )
  },
  NoteCallout: ({ tone, title, body, appearance, marker, level, children }) => {
    const indent = level === 2 ? 'pl-4' : level === 3 ? 'pl-8' : ''
    const sourceEmpty = !body ? 'true' : undefined
    if (appearance === 'prose') {
      return (
        <div
          data-kgiu-note="prose"
          data-note-source-empty={sourceEmpty}
          className={`flex items-baseline gap-3 leading-relaxed text-[var(--eb-ink)] ${indent}`}
        >
          {marker ? <span className="kgiu-note-marker shrink-0 font-bold">{marker}</span> : null}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      )
    }
    if (appearance === 'reference') {
      return (
        <div
          data-kgiu-note="reference"
          data-note-source-empty={sourceEmpty}
          className="kgiu-note-reference flex items-start gap-2 py-1 font-medium"
        >
          <span data-kgiu-ref-icon="" aria-hidden="true" className="shrink-0">
            ☞
          </span>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      )
    }
    if (appearance === 'erratum') {
      return (
        <div
          data-kgiu-note="erratum"
          data-note-source-empty={sourceEmpty}
          className="kgiu-note-erratum rounded-lg border px-4 py-2 text-xs leading-relaxed"
        >
          {children}
        </div>
      )
    }
    return (
      <aside
        data-kgiu-note={appearance ?? tone}
        data-note-source-empty={sourceEmpty}
        className="kgiu-frame-note flex flex-col gap-2 rounded-lg border p-4"
      >
        {title ? <h4 className="font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(title)}</h4> : null}
        <div className="text-pretty leading-relaxed">{children}</div>
      </aside>
    )
  },
  IllustrationFrame: ({ src, alt, caption, assetId }) => (
    <figure className="kgiu-illustration-fig flex flex-col items-center gap-2">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} data-media-slot={assetId} className="kgiu-illustration-img max-h-96 w-auto max-w-full rounded-lg object-contain" />
      ) : (
        <KgiuImagePlaceholder alt={alt} assetId={assetId} />
      )}
      {caption ? <figcaption className="text-center text-pretty text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(caption)}</figcaption> : null}
    </figure>
  ),
}

export const kgiuSeriesOptionalCapabilities: EbookOptionalCapabilities = {
  CueTable: (props) => <KgiuCueTable {...props} />,
  DialogueBlock: (props) => <KgiuDialogueBlock {...props} />,
  ExampleBox: (props) => <KgiuExampleBox {...props} />,
  LabeledDiagram: (props) => <KgiuLabeledDiagram {...props} />,
  SpeakingDrill: (props) => <KgiuSpeakingDrill {...props} />,
  ExerciseMatch: (props) => <KgiuExerciseMatch {...props} />,
  IllustrationGallery: (props) => <KgiuIllustrationGallery {...props} />,
  WordBank: ({ words }) => (
    <div className="kgiu-word-bank flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-2.5">
      <span className="kgiu-word-bank-badge shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
        보기
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-1.5 font-medium">
        {words.map((word) => (
          <span key={word} className="text-[var(--eb-ink)]">
            {renderInlineEmphasis(word)}
          </span>
        ))}
      </div>
    </div>
  ),
  LabeledDiagramOverlay: ({ src, alt, appearance, assetId, children }) => (
    <div
      data-appearance={appearance}
      className={`kgiu-diagram-frame relative mx-auto w-full overflow-hidden rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] ${
        appearance === 'numbers' ? 'max-w-2xl' : 'max-w-md'
      }`}
    >
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} data-media-slot={assetId} className="block h-auto w-full object-contain" />
      ) : (
        <KgiuImagePlaceholder alt={alt} aspect="4 / 3" assetId={assetId} />
      )}
      {children}
    </div>
  ),
}

export const kgiuSeriesKit: EbookTemplateKit = defineEbookKit({
  coreKit: kgiuSeriesCoreKit,
  optionalCapabilities: kgiuSeriesOptionalCapabilities,
  strategies: {
    ...defaultStrategies,
    pageLayout: kgiuPageLayout,
    question: createKgiuQuestionStrategy(),
    exerciseBehavior: retryThenRevealBehavior,
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
