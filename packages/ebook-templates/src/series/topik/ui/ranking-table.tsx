import type { ReactNode } from 'react'

import { useHost } from '../../../core/kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { BookTableColumnGroupRow, type BookTableColumnGroup } from '../../../core/primitives/book-table-groups.tsx'
import { stackedCellProps, useTableFit, type BookTableColumn } from '../../../core/primitives/book-table-stack.ts'
import type { EbookCueTableLayout } from '../../../core/schema/index.ts'
import { isRankingCaption, RankingTopBar, TwoColRankingView, VocabColumnsView } from './ranking-table-layouts.tsx'

export interface RankingTableProps {
  caption?: string
  badge?: string
  footnote?: string
  layout?: EbookCueTableLayout
  headers: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  columnGroups?: readonly BookTableColumnGroup[]
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  columns?: readonly BookTableColumn[]
  headerHidden?: boolean
}

export function RankingTable({
  caption,
  badge,
  footnote,
  layout = 'default',
  headers,
  rows,
  columnGroups,
  firstCellSpans,
  secondCellSpans,
  columns,
  headerHidden = false,
}: RankingTableProps): ReactNode {
  const host = useHost()
  const { frameRef, frameProps } = useTableFit()
  const label = caption ?? host.t('ebook.table.label')

  if (layout === 'two-col') {
    return (
      <TwoColRankingView
        caption={caption}
        badge={badge}
        footnote={footnote}
        headers={headers}
        headerHidden={headerHidden}
        rows={rows}
        label={label}
      />
    )
  }
  if (layout === 'vocab-columns') {
    return (
      <VocabColumnsView
        caption={caption}
        badge={badge}
        footnote={footnote}
        headers={headers}
        headerHidden={headerHidden}
        rows={rows}
        label={label}
      />
    )
  }

  const isRanking = isRankingCaption(caption)
  const multiLabelCols = headers.length >= 3
  const mobileStack = headers.length >= 3 && (columnGroups === undefined || columnGroups.length === 0)
  return (
    <div
      ref={frameRef}
      {...frameProps}
      tabIndex={0}
      role="region"
      aria-label={stripInlineEmphasis(label)}
      className={mobileStack ? 'flex flex-col gap-2 sm:overflow-x-auto' : 'flex flex-col gap-2 overflow-x-auto'}
    >
      <RankingTopBar caption={caption} badge={badge} isRanking={isRanking} />
      <table
        data-tr-ranking={isRanking ? 'true' : undefined}
        data-mobile-stack={mobileStack ? 'true' : undefined}
        className="tr-ranking w-full border-collapse text-left text-sm"
      >
        <thead>
          <BookTableColumnGroupRow groups={columnGroups} rowClassName="border-b" cellClassName="whitespace-nowrap border px-4 py-2 text-center font-bold" />
          <tr className={headerHidden ? 'sr-only' : 'tr-ranking-head'}>
            {headers.map((header, idx) => (
              <th key={`${header}-${String(idx)}`} className={`whitespace-nowrap px-4 py-2 text-center font-bold ${isRanking ? 'border-b' : 'border'}`}>
                {renderInlineEmphasis(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, rIdx) => {
            const span0 = firstCellSpans?.[rIdx] ?? 1
            const span1 = secondCellSpans?.[rIdx] ?? 1
            return (
              <tr key={rIdx}>
                {cells.map((cell, cIdx) => {
                  if (cIdx === 0 && span0 === 0) return null
                  if (cIdx === 1 && span1 === 0) return null
                  const rowSpan =
                    cIdx === 0 && span0 > 1
                      ? span0
                      : cIdx === 1 && span1 > 1
                        ? span1
                        : undefined
                  const colRole =
                    cIdx === 0 ? '0' : cIdx === 1 || (span1 === 0 && cIdx === 2) ? '1' : 'rest'
                  const rawHeader = headers[cIdx]
                  const colLabel =
                    mobileStack && rawHeader && (!isRanking || colRole === 'rest')
                      ? stripInlineEmphasis(rawHeader)
                      : undefined
                  const isLastExampleCol =
                    mobileStack && isRanking && colRole === 'rest' && cIdx === cells.length - 1 && cIdx >= 3
                  return (
                    <td
                      key={cIdx}
                      {...(mobileStack ? { 'data-col-label': colLabel } : stackedCellProps(columns?.[cIdx], cIdx))}
                      rowSpan={rowSpan}
                      data-col-idx={mobileStack ? colRole : undefined}
                      data-col-last={isLastExampleCol ? 'true' : undefined}
                      className={`px-4 py-2 align-middle whitespace-pre-line ${isRanking ? 'border-b' : 'border'} ${
                        cIdx === 0
                          ? 'tr-rank-first text-center font-bold'
                          : cIdx === cells.length - 1
                            ? 'tr-serif'
                            : multiLabelCols && cIdx === 1
                              ? 'text-center font-medium'
                              : rowSpan !== undefined && rowSpan > 1
                                ? 'text-center font-medium'
                                : ''
                      }`}
                    >
                      {isRanking && cIdx === 0 ? (
                        <span className="tr-rank-num inline-flex size-7 items-center justify-center rounded-full text-xs font-bold tabular-nums">
                          {cell}
                        </span>
                      ) : (
                        cell
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      {footnote ? (
        <p data-tr-table-footnote="" className="eb-muted-ink text-xs leading-5">
          {renderInlineEmphasis(footnote)}
        </p>
      ) : null}
    </div>
  )
}
