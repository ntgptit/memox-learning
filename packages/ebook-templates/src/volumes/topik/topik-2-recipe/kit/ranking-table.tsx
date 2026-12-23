import type { ReactNode } from 'react'

import { useHost } from '../../../../core/kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { BookTableColumnGroupRow, type BookTableColumnGroup } from '../../../../core/primitives/book-table-groups.tsx'
import { stackedCellProps, useTableFit, type BookTableColumn } from '../../../../core/primitives/book-table-stack.ts'
import type { EbookCueTableLayout } from '../../../../core/schema/index.ts'

const RANKING = /^Ranking\b/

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

function RankingTopBar({
  caption,
  badge,
  isRanking,
}: {
  caption?: string
  badge?: string
  isRanking: boolean
}): ReactNode {
  if (!caption && !badge) return null
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      {caption ? (
        <span className={`${isRanking ? 'tr-ranking-pill px-4 py-1 sm:px-5' : 'tr-table-pill rounded-[calc(0.5lh+0.25rem)] px-3.5 py-1 sm:px-4'} text-xs font-bold sm:text-sm`}>
          {renderInlineEmphasis(caption)}
        </span>
      ) : (
        <span />
      )}
      {badge ? (
        <span
          data-tr-ranking-badge=""
          className="tr-ranking-corner-badge inline-flex items-center gap-1.5 rounded-t-[1.75rem] px-4 pb-1 pt-2 text-xs font-bold tracking-tight"
        >
          {renderInlineEmphasis(badge)}
        </span>
      ) : null}
    </div>
  )
}

function TwoColRankingView({
  caption,
  badge,
  footnote,
  headers,
  headerHidden,
  rows,
  label,
}: {
  caption?: string
  badge?: string
  footnote?: string
  headers: readonly string[]
  headerHidden: boolean
  rows: readonly (readonly ReactNode[])[]
  label: string
}): ReactNode {
  const isRanking = caption !== undefined && RANKING.test(caption)
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={stripInlineEmphasis(label)}
      data-tr-ranking={isRanking ? 'true' : undefined}
      data-tr-ranking-layout="two-col"
      className="flex flex-col gap-0"
    >
      <RankingTopBar caption={caption} badge={badge} isRanking={isRanking} />
      <div className="tr-ranking-2col border-t-2">
        <div
          className={
            headerHidden
              ? 'sr-only'
              : 'tr-ranking-head grid grid-cols-1 border-b text-xs font-bold sm:grid-cols-2'
          }
        >
          <div className="grid grid-cols-[3rem_minmax(0,1fr)] sm:border-r">
            <span className="border-r px-2 py-2 text-center">{renderInlineEmphasis(headers[0] ?? '')}</span>
            <span className="px-3.5 py-2">{renderInlineEmphasis(headers[1] ?? '')}</span>
          </div>
          <div className="hidden grid-cols-[3rem_minmax(0,1fr)] sm:grid" aria-hidden="true">
            <span className="border-r px-2 py-2 text-center">{renderInlineEmphasis(headers[0] ?? '')}</span>
            <span className="px-3.5 py-2">{renderInlineEmphasis(headers[1] ?? '')}</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2">
          {rows.map((cells, idx) => (
            <div
              key={idx}
              className="tr-ranking-2col-item grid grid-cols-[3rem_minmax(0,1fr)] items-start border-b sm:odd:border-r"
            >
              <div className="tr-rank-first flex justify-center border-r px-2 py-3 text-center font-bold">
                <span className="tr-rank-num inline-flex size-7 items-center justify-center rounded-full text-xs font-bold tabular-nums">
                  {cells[0]}
                </span>
              </div>
              <div className="flex min-w-0 flex-col gap-1 px-3.5 py-3 text-sm leading-6 whitespace-pre-line">
                {cells.slice(1).map((cell, cIdx) => (
                  <div key={cIdx} className={cIdx === 0 ? 'font-medium' : 'eb-muted-ink text-xs'}>
                    {cell}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {footnote ? (
        <p data-tr-table-footnote="" className="eb-muted-ink mt-2 text-xs leading-5">
          {renderInlineEmphasis(footnote)}
        </p>
      ) : null}
    </div>
  )
}

function VocabColumnsView({
  caption,
  badge,
  footnote,
  headers,
  headerHidden,
  rows,
  label,
}: {
  caption?: string
  badge?: string
  footnote?: string
  headers: readonly string[]
  headerHidden: boolean
  rows: readonly (readonly ReactNode[])[]
  label: string
}): ReactNode {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={stripInlineEmphasis(label)}
      data-tr-ranking-layout="vocab-columns"
      className="flex flex-col gap-2 overflow-x-auto"
    >
      <RankingTopBar caption={caption} badge={badge} isRanking={false} />
      <table className="tr-vocab-cols w-full border-collapse text-left text-sm">
        <thead>
          <tr className={headerHidden ? 'sr-only' : 'tr-vocab-cols-head border-b'}>
            {headers.map((header, idx) => (
              <th key={`${header}-${String(idx)}`} className="whitespace-nowrap px-3 py-2 text-center font-bold">
                {renderInlineEmphasis(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, rIdx) => (
            <tr key={rIdx}>
              {cells.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={`tr-vocab-cols-cell tr-serif px-2.5 py-1.5 align-top whitespace-pre-line text-pretty text-sm leading-6 sm:px-3 ${
                    cIdx > 0 ? 'border-l' : ''
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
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

  const isRanking = caption !== undefined && RANKING.test(caption)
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
