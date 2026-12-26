import { Fragment, type CSSProperties, type ReactNode } from 'react'

import type { EbookOptionalCapabilities } from '../../../../core/kit/contract.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import { lookOf } from './look.ts'
import { BookTableColumnWidths } from '../../../../core/primitives/book-table-groups.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { isCalendarTable, stackedCellProps, useTableFit } from '../../../../core/primitives/book-table-stack.ts'

type CueTableProps = Parameters<NonNullable<EbookOptionalCapabilities['CueTable']>>[0]
type CellMeta = { rowSpan?: number; colSpan?: number; tone?: string }

/** Column every cell starts in, with the merged cells of the rows above counted. */
function startColumns(rows: CueTableProps['rows'], meta: readonly (readonly CellMeta[])[] | undefined, firstSpans: readonly number[] | undefined): number[][] {
  const taken: number[] = []
  return rows.map((cells, rowIdx) => {
    let column = 0
    const starts = cells.map((_, cellIdx) => {
      if (cellIdx === 0 && firstSpans?.[rowIdx] === 0) return -1
      while ((taken[column] ?? 0) > rowIdx) column += 1
      const start = column
      const span = meta?.[rowIdx]?.[cellIdx]
      const rowSpan = span?.rowSpan ?? (cellIdx === 0 ? (firstSpans?.[rowIdx] ?? 1) : 1)
      for (let offset = 0; offset < (span?.colSpan ?? 1); offset += 1) taken[start + offset] = rowIdx + rowSpan
      column = start + (span?.colSpan ?? 1)
      return start
    })
    return starts
  })
}

function GoalList({ caption, rows, cellMeta, tight }: Pick<CueTableProps, 'caption' | 'rows' | 'cellMeta'> & { tight: boolean }): ReactNode {
  return (
    <div data-tight={tight ? '' : undefined} className="b4-goals">
      {caption ? <h2 className="b4-goals-title">{renderInlineEmphasis(caption)}</h2> : null}
      <table>
        <tbody>
          {rows.map((cells, rowIdx) => (
            <tr key={rowIdx}>
              {cells.map((cell, cellIdx) => {
                const Cell = cellIdx === 0 ? 'th' : 'td'
                return (
                  <Cell key={cellIdx} scope={cellIdx === 0 ? 'row' : undefined} colSpan={cellMeta?.[rowIdx]?.[cellIdx]?.colSpan}>
                    {cell}
                  </Cell>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Every point of a list hangs behind its own dot. */
function points(cell: ReactNode, text: string | undefined): ReactNode {
  if (!text?.includes('\n\u2022')) return cell
  return text.split('\n').map((line) => <span key={line} className="b4-hang">{line}</span>)
}

export const CueTable: NonNullable<EbookOptionalCapabilities['CueTable']> = (props) => {
  const { caption, badge, footnote, audioCue, appearance, headers, headerCells, rows, columnGroups, firstCellSpans, secondCellSpans, cellMeta, cellText, rowNotes, headerHidden, rowHeader, headerColumns, columnWeights, cellEmpty, columns, translationLang } = props
  const host = useHost()
  const { frameRef, frameProps } = useTableFit()
  if (appearance === 'goals' || appearance === 'goals-tight') return <GoalList tight={appearance === 'goals-tight'} caption={caption} rows={rows} cellMeta={cellMeta} />
  const starts = startColumns(rows, cellMeta, firstCellSpans)
  const headColumns = headerColumns ?? (rowHeader ? 1 : 0)
  const heads = headerCells ?? headers.map((header) => ({ content: renderInlineEmphasis(header), colSpan: undefined, tone: undefined }))
  const label = stripInlineEmphasis(caption) ?? host.t('ebook.table.label')
  const { look, row } = lookOf(appearance)
  /** The meaning of a row of many narrow cells needs the whole width. */
  const notesUnder = headers.length > 4 && !cellMeta?.some((cells) => cells?.some((meta) => (meta?.rowSpan ?? 1) > 1))
  const noteOf = (rowIdx: number): string | undefined => (rowNotes?.[rowIdx] === cellText?.[rowIdx]?.join(', ') ? undefined : rowNotes?.[rowIdx])
  return (
    <div data-b4-look={look} data-b4-rows={row} style={row ? { '--b4-row': row } as CSSProperties : undefined} className="b4-table">
      {caption || badge || audioCue ? (
        <div className="b4-table-title">
          {caption ? <p>{renderInlineEmphasis(caption)}</p> : null}
          {badge ? <span>{renderInlineEmphasis(badge)}</span> : null}
          {audioCue}
        </div>
      ) : null}
      <div ref={frameRef} {...frameProps} data-table-calendar={isCalendarTable(headers) ? '' : undefined} tabIndex={0} role="region" aria-label={label} className="b4-table-scroll">
        <table data-columns={headers.length} data-weighed={columnWeights ? '' : undefined}>
          <BookTableColumnWidths weights={columnWeights} />
          <thead className={headerHidden && !columnGroups?.length ? 'sr-only' : undefined}>
            {columnGroups && columnGroups.length > 0 ? (
              <tr>
                {columnGroups.map((group, idx) => (
                  <th key={idx} scope="colgroup" colSpan={group.span}>
                    {renderInlineEmphasis(group.label)}
                    {group.translated ? <span lang={translationLang} className="b4-tr">{renderInlineEmphasis(group.translated)}</span> : null}
                  </th>
                ))}
              </tr>
            ) : null}
            <tr className={headerHidden ? 'sr-only' : undefined}>
              {heads.map((head, idx) =>
                headerCells === undefined && headers[idx] === '' ? <td key={idx} /> : (
                  <th key={idx} scope="col" colSpan={head.colSpan} data-cell-tone={head.tone}>
                    {head.content}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rowIdx) => (
              <Fragment key={rowIdx}>
                <tr>
                  {cells.map((cell, cellIdx) => {
                    const start = starts[rowIdx]?.[cellIdx] ?? cellIdx
                    if (start < 0 || (cellIdx === 1 && secondCellSpans?.[rowIdx] === 0)) return null
                    const meta = cellMeta?.[rowIdx]?.[cellIdx]
                    const grouped = cellIdx === 0 ? firstCellSpans?.[rowIdx] : cellIdx === 1 ? secondCellSpans?.[rowIdx] : undefined
                    const rowSpan = meta?.rowSpan ?? (grouped !== undefined && grouped > 1 ? grouped : undefined)
                    const isHead = start < headColumns
                    const Cell = isHead ? 'th' : 'td'
                    const note = cellIdx === cells.length - 1 && !notesUnder ? noteOf(rowIdx) : undefined
                    return (
                      <Cell
                        key={cellIdx}
                        {...stackedCellProps(columns?.[start], start)}
                        scope={isHead ? 'row' : undefined}
                        rowSpan={rowSpan}
                        colSpan={meta?.colSpan}
                        data-start={start === 0 ? '' : undefined}
                        data-cell-tone={meta?.tone}
                        data-empty={cellEmpty?.[rowIdx]?.[cellIdx] ? '' : undefined}
                      >
                        {meta?.tone === 'hang' ? points(cell, cellText?.[rowIdx]?.[cellIdx]) : cell}
                        {note ? <span lang={translationLang} className="b4-tr">{renderInlineEmphasis(note)}</span> : null}
                      </Cell>
                    )
                  })}
                </tr>
                {notesUnder && noteOf(rowIdx) ? (
                  <tr data-table-row-note="" className="b4-row-note">
                    <td colSpan={headers.length}><span lang={translationLang} className="b4-tr">{renderInlineEmphasis(noteOf(rowIdx))}</span></td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {footnote ? <p className="b4-table-foot">{renderInlineEmphasis(footnote)}</p> : null}
    </div>
  )
}
