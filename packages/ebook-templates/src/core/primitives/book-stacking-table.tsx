import { Fragment, type ReactNode } from 'react'

import { renderInlineEmphasis, stripInlineEmphasis } from './book-inline-text.tsx'
import { BookTableColumnGroupRow, type BookTableColumnGroup } from './book-table-groups.tsx'
import { BookTableRowNote, spansWithRowNotes } from './book-table-notes.tsx'
import { isCalendarTable, stackedCellProps, useTableFit, type BookTableColumn } from './book-table-stack.ts'

/** The table of a book whose kit does not hold wide tables: it turns into stacked rows where it does not fit. */
export function StackingCueTable({
  caption,
  badge,
  footnote,
  appearance,
  headers,
  rows,
  columnGroups,
  firstCellSpans,
  secondCellSpans,
  rowNotes,
  columns,
  headerHidden = false,
  translationLang,
  fallbackLabel,
}: {
  caption?: string
  badge?: string
  footnote?: string
  appearance?: string
  headers: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  columnGroups?: readonly BookTableColumnGroup[]
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  rowNotes?: readonly (string | undefined)[]
  columns?: readonly BookTableColumn[]
  headerHidden?: boolean
  translationLang?: string
  fallbackLabel: string
}): ReactNode {
  const { frameRef, frameProps } = useTableFit()
  const firstSpans = spansWithRowNotes(firstCellSpans, rowNotes)
  const secondSpans = spansWithRowNotes(secondCellSpans, rowNotes)
  return (
    <div tabIndex={0} role="region" aria-label={stripInlineEmphasis(caption ?? fallbackLabel)} data-appearance={appearance} className="flex flex-col gap-1.5 overflow-x-auto">
      <div ref={frameRef} {...frameProps} data-table-calendar={isCalendarTable(headers) ? '' : undefined} className="@container overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-left text-sm">
          {caption || badge ? (
            <caption className="border-b border-border bg-muted/40 px-2 sm:px-3 py-2 text-left font-semibold text-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
                {badge ? <span className="text-xs font-medium text-muted-foreground">{renderInlineEmphasis(badge)}</span> : null}
              </div>
            </caption>
          ) : null}
          <thead>
            <BookTableColumnGroupRow groups={columnGroups} translationLang={translationLang} rowClassName="border-b border-border bg-muted/50" cellClassName="px-2 sm:px-3 py-2 sm:whitespace-nowrap font-semibold text-foreground" />
            <tr className={headerHidden ? 'sr-only' : 'border-b border-border bg-muted/50'}>
              {headers.map((header, idx) => (
                <th key={`${header}-${String(idx)}`} className="px-2 sm:px-3 py-2 sm:whitespace-nowrap font-semibold text-foreground">
                  {renderInlineEmphasis(header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rowIdx) => {
              const span0 = firstSpans?.[rowIdx] ?? 1
              const span1 = secondSpans?.[rowIdx] ?? 1
              return (
                <Fragment key={rowIdx}>
                  <tr className={rowNotes?.[rowIdx] ? undefined : 'border-b border-border last:border-b-0'}>
                    {cells.map((cell, cellIdx) => {
                      if (cellIdx === 0 && span0 === 0) return null
                      if (cellIdx === 1 && span1 === 0) return null
                      const rowSpan =
                        cellIdx === 0 && span0 > 1
                          ? span0
                          : cellIdx === 1 && span1 > 1
                            ? span1
                            : undefined
                      return (
                        <td key={cellIdx} {...stackedCellProps(columns?.[cellIdx], cellIdx)} rowSpan={rowSpan} className="px-2 sm:px-3 py-2 text-foreground">
                          {cell}
                        </td>
                      )
                    })}
                  </tr>
                  <BookTableRowNote
                    note={rowNotes?.[rowIdx]}
                    rowIdx={rowIdx}
                    columnCount={cells.length}
                    firstCellSpans={firstCellSpans}
                    secondCellSpans={secondCellSpans}
                    translationLang={translationLang}
                    rowClassName="border-b border-border last:border-b-0"
                    cellClassName="px-2 sm:px-3 pb-2.5"
                  />
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {footnote ? <p className="text-xs text-muted-foreground">{renderInlineEmphasis(footnote)}</p> : null}
    </div>
  )
}
