import type { ReactNode } from 'react'

import { renderInlineEmphasis } from './book-inline-text.tsx'

type RowNotes = readonly (string | undefined)[]
type CellSpans = readonly number[]

export function spansWithRowNotes(spans: CellSpans | undefined, notes: RowNotes | undefined): CellSpans | undefined {
  if (spans === undefined || notes === undefined) return spans
  return spans.map((span, rowIdx) => {
    if (span <= 1) return span
    return span + notes.slice(rowIdx, rowIdx + span).filter(Boolean).length
  })
}

function isRowSpanned(spans: CellSpans | undefined, rowIdx: number): boolean {
  return (spans?.[rowIdx] ?? 1) !== 1
}

export function BookTableRowNote({
  note,
  rowIdx,
  columnCount,
  firstCellSpans,
  secondCellSpans,
  translationLang,
  rowClassName,
  cellClassName,
}: {
  note: string | undefined
  rowIdx: number
  columnCount: number
  firstCellSpans?: CellSpans
  secondCellSpans?: CellSpans
  translationLang?: string
  rowClassName: string
  cellClassName: string
}): ReactNode {
  if (!note) return null
  const coveredColumns = Number(isRowSpanned(firstCellSpans, rowIdx)) + Number(isRowSpanned(secondCellSpans, rowIdx))
  return (
    <tr data-table-row-note="" className={rowClassName}>
      <td colSpan={columnCount - coveredColumns} className={cellClassName}>
        <p lang={translationLang} className="eb-translation-line eb-muted-ink sticky left-2 max-w-[calc(100cqi-2rem)] text-pretty text-xs font-normal leading-5 sm:left-4">
          {renderInlineEmphasis(note)}
        </p>
      </td>
    </tr>
  )
}

export function mergeRowNotesIntoLastCell(
  rows: readonly (readonly ReactNode[])[],
  notes: RowNotes | undefined,
  firstCellSpans?: CellSpans,
  secondCellSpans?: CellSpans,
  translationLang?: string,
): readonly (readonly ReactNode[])[] {
  if (notes === undefined) return rows
  return rows.map((cells, rowIdx) => {
    const note = notes[rowIdx]
    if (!note) return cells
    const isVisible = (cellIdx: number) =>
      !(cellIdx === 0 && firstCellSpans?.[rowIdx] === 0) && !(cellIdx === 1 && secondCellSpans?.[rowIdx] === 0)
    const lastVisibleIdx = cells.findLastIndex((_, cellIdx) => isVisible(cellIdx))
    return cells.map((cell, cellIdx) =>
      cellIdx === lastVisibleIdx ? (
        <div key={`row-note-${String(rowIdx)}`} data-cue-cell-stack="" className="flex flex-col gap-0.5">
          <div>{cell}</div>
          <p lang={translationLang} className="eb-translation-line eb-muted-ink text-pretty text-xs font-normal leading-5">{renderInlineEmphasis(note)}</p>
        </div>
      ) : (
        cell
      ),
    )
  })
}

const LONG_CELL_TEXT = 12
const GRAMMAR_ENDING = /^[-–].{7,}/

export function BookTableCellText({ text, children }: { text: string; children: ReactNode }): ReactNode {
  const trimmed = text.trim()
  if (trimmed.length >= LONG_CELL_TEXT) return <div data-cell-floor="" className="min-w-24">{children}</div>
  if (GRAMMAR_ENDING.test(trimmed)) return <div data-cell-floor="" className="min-w-18">{children}</div>
  return children
}
