import { useContext, type ReactNode } from 'react'

import { EbookHostOverrideProvider, useHost } from '../../core/kit/context.tsx'
import { stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { resolveTranslation, titleTranslation } from '../../core/blocks/translation-text.ts'
import type { EbookRuntimeHost } from '../../core/host/runtime-host.ts'
import { translationKey, type EbookBlock } from '../../core/schema/index.ts'
import type { FrameRenderProps } from '../../core/strategies/page-frames.tsx'
import { KgiuSharedExerciseTranslationContext } from './question-strategy.tsx'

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

/** Whether the button of an exercise changes a note or passage that leads it. A note without a source text shows its translation all the time. */
export function leadBlockHasTranslation(blk: EbookBlock, host: EbookRuntimeHost): boolean {
  const shown = { ...host, showTranslation: true }
  const key = translationKey.block(blk.blockId)
  if (blk.kind === 'page-note') {
    const { title, body, tone } = blk.payload
    const titleTr = title === undefined ? resolveTranslation(shown, key) : tone === 'tip' ? undefined : titleTranslation(shown, key, title)
    const bodyTr = body ? resolveTranslation(shown, translationKey.note(blk.blockId), body) : undefined
    return Boolean(titleTr ?? bodyTr)
  }
  if (blk.kind !== 'reading-passage') return false
  if (titleTranslation(shown, key, blk.payload.title)) return true
  return blk.payload.paragraphs.some((para) => resolveTranslation(shown, translationKey.line(para.lineId), para.text))
}

export function KgiuSharedExerciseLeadWrapper({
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
  const hasAny = showOwnToggle && groupBlocks.some((b) => leadBlockHasTranslation(b, host))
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
      <EbookHostOverrideProvider host={{ ...host, showTranslation: effectiveShow }}>{children}</EbookHostOverrideProvider>
    </div>
  )
}

function splitCompareColumnRows(colBlocks: readonly EbookBlock[]): { header?: EbookBlock; rows: EbookBlock[][] } {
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
      blk.kind === 'page-note' && typeof blk.payload.marker === 'string' && /^\(\d+\)$/.test(blk.payload.marker.trim())
    if (isNumberedMarker || rows.length === 0) {
      rows.push([blk])
    } else {
      rows[rows.length - 1]!.push(blk)
    }
  }
  return { header, rows }
}

export function renderAlignedCompareBlocks(
  blocks: readonly EbookBlock[],
  renderBlock: (blk: EbookBlock) => ReactNode,
): ReactNode | null {
  if (blocks.some((blk) => blk.frame?.column === 3)) return null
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
      {fullBefore.length > 0 ? <div className="flex flex-col gap-3">{fullBefore.map((b) => renderBlock(b))}</div> : null}
      <div data-kgiu-compare-table="aligned" className="kgiu-compare-table overflow-hidden rounded-lg border bg-[var(--eb-paper)]">
        <div className="kgiu-compare-grid">
          {hasHeaders ? (
            <div data-cmp-col="1" data-cmp-row="1" data-cmp-kind="head" style={{ '--cmp-col': 1, '--cmp-row': 1 } as React.CSSProperties} className="kgiu-compare-cell kgiu-compare-head-cell">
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
            <div data-cmp-col="2" data-cmp-row="1" data-cmp-kind="head" style={{ '--cmp-col': 2, '--cmp-row': 1 } as React.CSSProperties} className="kgiu-compare-cell kgiu-compare-head-cell">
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
      {fullAfter.length > 0 ? <div className="flex flex-col gap-3">{fullAfter.map((b) => renderBlock(b))}</div> : null}
    </>
  )
}

export function frameAccessibleLabel(frame: { kind: string; label?: string }, blocks: readonly EbookBlock[]): string {
  if (frame.label && frame.label.trim().length > 0) return stripInlineEmphasis(frame.label)
  const first = blocks[0]
  if (first?.kind === 'section-heading') return stripInlineEmphasis(first.payload.title)
  return frame.kind
}
