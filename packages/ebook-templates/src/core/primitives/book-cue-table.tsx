import type { ReactNode } from 'react'

import {
  computeRealColumns,
  detectRepeatingColumnGroups,
  MobileRepeatingGroupTables,
  type CueTableCellMeta,
  type CueTableHeaderCellView,
} from './book-cue-table-parts.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from './book-inline-text.tsx'
import { ScrollableTableBox } from './book-scroll-table-box.tsx'
import { mergeRowNotesIntoLastCell } from './book-table-notes.tsx'
import { BookTableColumnGroupRow, BookTableColumnWidths, columnsUnderBlankGroups, type BookTableColumnGroup } from './book-table-groups.tsx'

export { detectRepeatingColumnGroups, type CueTableCellMeta, type CueTableHeaderCellView }

export interface DefaultCueTableProps {
  caption?: string
  badge?: string
  footnote?: ReactNode
  audioCue?: ReactNode
  appearance?: string
  /** Translation of a whole row; it goes under the last cell, so the table keeps its columns. */
  rowNotes?: readonly (string | undefined)[]
  headers: readonly string[]
  headerCells?: readonly CueTableHeaderCellView[]
  rows: readonly (readonly ReactNode[])[]
  columnGroups?: readonly BookTableColumnGroup[]
  /** How a column group without a label is drawn: an empty cell, or the column head reaching up over both rows. */
  blankGroups?: 'empty-cell' | 'merge-head'
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  cellMeta?: readonly (readonly CueTableCellMeta[])[]
  headerHidden?: boolean
  rowHeader?: boolean
  headerColumns?: number
  columnWeights?: readonly number[]
  cellEmpty?: readonly (readonly boolean[])[]
  translationLang?: string
  fallbackLabel: string
}

export function DefaultCueTable({
  caption,
  badge,
  footnote,
  audioCue,
  appearance,
  headers,
  headerCells,
  rows: printedRows,
  rowNotes,
  columnGroups,
  blankGroups = 'empty-cell',
  firstCellSpans,
  secondCellSpans,
  cellMeta,
  headerHidden = false,
  rowHeader = false,
  headerColumns,
  columnWeights,
  cellEmpty,
  translationLang,
  fallbackLabel,
}: DefaultCueTableProps): ReactNode {
  const rows = mergeRowNotesIntoLastCell(printedRows, rowNotes, firstCellSpans, secondCellSpans, translationLang)
  const label = caption ?? fallbackLabel
  const headerColCount = headerColumns !== undefined ? headerColumns : rowHeader ? 1 : 0
  const hasExplicitSpans =
    cellMeta?.some((row) => row.some((meta) => (meta.rowSpan ?? 1) > 1 || (meta.colSpan ?? 1) > 1)) ?? false
  const hasRowGroups =
    (firstCellSpans !== undefined && firstCellSpans.some((s) => s !== 1)) ||
    (secondCellSpans !== undefined && secondCellSpans.some((s) => s !== 1))
  const repeatingPlan = hasRowGroups ? null : detectRepeatingColumnGroups(headers, columnGroups, hasExplicitSpans)

  const realCols = computeRealColumns(rows, headers.length, firstCellSpans, secondCellSpans, cellMeta)
  const rowHasMergedSubgroupBelow: boolean[] = rows.map((_, rIdx) => {
    if (rIdx >= rows.length - 1) return false
    const rowMeta = cellMeta?.[rIdx]
    const span1 = secondCellSpans?.[rIdx] ?? 1
    if (span1 > 1) return true
    if (rowMeta?.some((m, cIdx) => (realCols[rIdx]?.[cIdx] ?? cIdx) >= 1 && (m.rowSpan ?? 1) > 1)) return true
    const nextCols = realCols[rIdx + 1] ?? []
    const nextRowMeta = cellMeta?.[rIdx + 1]
    const nextRowCoversCol1Horizontally = nextCols.some((startCol, cIdx) => {
      const cs = nextRowMeta?.[cIdx]?.colSpan ?? 1
      return startCol < 1 && startCol + cs > 1
    })
    return headerColCount >= 2 && !nextCols.includes(1) && !nextRowCoversCol1Horizontally
  })

  /** The first column stays in view while the table scrolls; a cell wider than the row heads scrolls with the rest. */
  const holdsFirstColumn = repeatingPlan === null
  const heldSpan = Math.max(1, headerColCount)
  const headViews: readonly CueTableHeaderCellView[] = headerCells ?? headers.map((header) => ({ content: renderInlineEmphasis(header) }))
  const headsMatchColumns = headViews.every((view) => (view.colSpan ?? 1) === 1)
  const mergedHeads: ReadonlySet<number> =
    blankGroups === 'merge-head' && !headerHidden && headsMatchColumns ? columnsUnderBlankGroups(columnGroups) : new Set<number>()
  const renderHead = (idx: number, rowSpan?: number): ReactNode => {
    const view = headViews[idx]
    if (view === undefined) return null
    return (
      <th
        key={`h-${String(idx)}`}
        scope="col"
        rowSpan={rowSpan}
        colSpan={view.colSpan && view.colSpan > 1 ? view.colSpan : undefined}
        data-sticky-col={holdsFirstColumn && idx === 0 && (view.colSpan ?? 1) <= heldSpan ? 'true' : undefined}
        data-cell-tone={view.tone}
        className="whitespace-nowrap px-3 py-2 font-semibold text-foreground"
      >
        {view.content}
      </th>
    )
  }

  const renderDesktopTable = (wrapperClassName: string) => (
    <div className={wrapperClassName}>
      <ScrollableTableBox ariaLabel={stripInlineEmphasis(label)} measureKey={translationLang}>
        <table
          data-sticky-first-col={holdsFirstColumn ? 'true' : undefined}
          data-has-col-groups={columnGroups && columnGroups.length > 0 ? 'true' : undefined}
          className={`w-full border-collapse text-left text-sm ${
            holdsFirstColumn ? 'eb-cue-table-sticky' : ''
          }`}
        >
          {caption || badge ? (
            <caption className="border-b border-border bg-muted/40 px-3 py-2 text-left font-semibold text-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
                {badge || audioCue ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {badge ? <span className="text-xs font-medium text-muted-foreground">{renderInlineEmphasis(badge)}</span> : null}
                    {audioCue}
                  </div>
                ) : null}
              </div>
            </caption>
          ) : null}
          <BookTableColumnWidths weights={columnWeights} />
          <thead>
            <BookTableColumnGroupRow
              groups={columnGroups}
              translationLang={translationLang}
              holdsFirstColumn={holdsFirstColumn}
              rowClassName="border-b border-border bg-muted/50"
              cellClassName="whitespace-nowrap px-3 py-2 font-semibold text-foreground"
              renderBlank={
                mergedHeads.size > 0
                  ? (startCol, span) => Array.from({ length: span }, (_, offset) => renderHead(startCol + offset, 2))
                  : undefined
              }
            />
            <tr className={headerHidden ? 'sr-only' : 'border-b border-border bg-muted/50'}>
              {headViews.map((_, idx) => (mergedHeads.has(idx) ? null : renderHead(idx)))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rowIdx) => {
              const span0 = firstCellSpans?.[rowIdx] ?? 1
              const span1 = secondCellSpans?.[rowIdx] ?? 1
              const rowMeta = cellMeta?.[rowIdx]
              const hasScopeRowHeader = cells.some((_, cIdx) => {
                if ((cIdx === 0 && span0 === 0) || (cIdx === 1 && span1 === 0)) return false
                const rc = realCols[rowIdx]?.[cIdx] ?? cIdx
                const m = rowMeta?.[cIdx]
                const rs =
                  m?.rowSpan && m.rowSpan > 1
                    ? m.rowSpan
                    : cIdx === 0 && span0 > 1
                      ? span0
                      : cIdx === 1 && span1 > 1
                        ? span1
                        : 1
                return rc >= 0 && rc < headerColCount && rs <= 1
              })
              return (
                <tr
                  key={rowIdx}
                  data-group-mid={rowHasMergedSubgroupBelow[rowIdx] ? 'true' : undefined}
                  data-has-row-header={hasScopeRowHeader ? 'true' : undefined}
                  className="border-b border-border last:border-b-0"
                >
                  {cells.map((cell, cellIdx) => {
                    if (cellIdx === 0 && span0 === 0) return null
                    if (cellIdx === 1 && span1 === 0) return null
                    const meta = rowMeta?.[cellIdx]
                    const rowSpan =
                      meta?.rowSpan && meta.rowSpan > 1
                        ? meta.rowSpan
                        : cellIdx === 0 && span0 > 1
                          ? span0
                          : cellIdx === 1 && span1 > 1
                            ? span1
                            : undefined
                    const colSpan = meta?.colSpan && meta.colSpan > 1 ? meta.colSpan : undefined
                    const realCol = realCols[rowIdx]?.[cellIdx] ?? cellIdx
                    const isRowHead = realCol >= 0 && realCol < headerColCount
                    const isStickyCol = holdsFirstColumn && realCol === 0 && (colSpan ?? 1) <= heldSpan
                    if (isRowHead) {
                      return (
                        <th key={cellIdx} scope={rowSpan !== undefined && rowSpan > 1 ? 'rowgroup' : 'row'} rowSpan={rowSpan} colSpan={colSpan} data-row-header="true" data-row-header-col={realCol > 0 ? String(realCol) : undefined} data-sticky-col={isStickyCol ? 'true' : undefined} data-cell-tone={meta?.tone} className="px-3 py-2 text-left font-semibold text-foreground">
                          {cell}
                        </th>
                      )
                    }
                    return (
                      <td key={cellIdx} rowSpan={rowSpan} colSpan={colSpan} data-sticky-col={isStickyCol ? 'true' : undefined} data-cell-tone={meta?.tone} className="px-3 py-2 text-foreground">
                        {cell}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </ScrollableTableBox>
    </div>
  )

  return (
    <div data-appearance={appearance} className="flex flex-col gap-1.5">
      {audioCue && !caption && !badge ? <div className="eb-table-audio flex justify-end">{audioCue}</div> : null}
      {repeatingPlan !== null ? (
        <>
          {renderDesktopTable('hidden sm:block')}
          <MobileRepeatingGroupTables
            label={label}
            caption={caption}
            badge={badge}
            audioCue={audioCue}
            repeatingPlan={repeatingPlan}
            headers={headers}
            headerCells={headerCells}
            rows={rows}
            cellMeta={cellMeta}
            cellEmpty={cellEmpty}
            headerHidden={headerHidden}
            headerColCount={headerColCount}
            translationLang={translationLang}
          />
        </>
      ) : (
        renderDesktopTable('')
      )}
      {footnote ? (
        <p className="text-xs text-muted-foreground">{typeof footnote === 'string' ? renderInlineEmphasis(footnote) : footnote}</p>
      ) : null}
    </div>
  )
}
