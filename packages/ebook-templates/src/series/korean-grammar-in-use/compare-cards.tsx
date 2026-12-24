import type { ReactNode } from 'react'

import { PrintedRun } from '../../core/explanation/printed-run.tsx'
import { computeRealColumns, type CueTableCellMeta, type CueTableHeaderCellView } from '../../core/primitives/book-cue-table-parts.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { BookTableColumnGroup } from '../../core/primitives/book-table-groups.tsx'
import { PHRASE_ROW_EM, textEm } from './cue-table-helpers.tsx'

interface PlacedCell {
  readonly key: string
  readonly text: string | undefined
  readonly content: ReactNode
}

interface CardEntry {
  readonly key: string
  readonly criteria: readonly (readonly PlacedCell[])[]
  readonly values: PlacedCell[]
}

export interface CompareCardsProps {
  headers: readonly string[]
  headerCells?: readonly CueTableHeaderCellView[]
  columnGroups?: readonly BookTableColumnGroup[]
  rows: readonly (readonly ReactNode[])[]
  cellText?: readonly (readonly string[])[]
  cellMeta?: readonly (readonly CueTableCellMeta[])[]
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  /** Columns that name the row; they head every entry of every card. */
  headColumns: number
  caption?: string
  badge?: string
  audioCue?: ReactNode
  footnote?: ReactNode
  translationLang?: string
}

const isBlankHead = (head: string | undefined): boolean => !/[\p{L}\p{N}]/u.test(head ?? '')

/** The cell that covers each square of the printed table: a merged cell stands in every row and column it spans. */
function placeCells({ rows, headers, cellText, cellMeta, firstCellSpans, secondCellSpans }: CompareCardsProps): (PlacedCell | undefined)[][] {
  const colCount = headers.length
  const starts = computeRealColumns(rows, colCount, firstCellSpans, secondCellSpans, cellMeta)
  const grid: (PlacedCell | undefined)[][] = rows.map(() => Array.from({ length: colCount }, () => undefined))
  rows.forEach((row, rowIdx) => {
    row.forEach((content, cellIdx) => {
      const col = starts[rowIdx]?.[cellIdx] ?? -1
      if (col < 0) return
      const meta = cellMeta?.[rowIdx]?.[cellIdx]
      const groupSpan = cellIdx === 0 ? firstCellSpans?.[rowIdx] : cellIdx === 1 ? secondCellSpans?.[rowIdx] : undefined
      const rowSpan = Math.max(meta?.rowSpan ?? 1, groupSpan ?? 1)
      const placed: PlacedCell = { key: `${String(rowIdx)}-${String(cellIdx)}`, text: cellText?.[rowIdx]?.[cellIdx], content }
      for (let r = rowIdx; r < Math.min(rows.length, rowIdx + rowSpan); r += 1) {
        for (let c = col; c < Math.min(colCount, col + (meta?.colSpan ?? 1)); c += 1) grid[r]![c] = placed
      }
    })
  })
  return grid
}

/** One card's entries: cells of the column under the same criteria share one entry, a cell over several rows is listed once. */
function cardEntries(grid: readonly (readonly (PlacedCell | undefined)[])[], col: number, leadCols: number): CardEntry[] {
  const entries: CardEntry[] = []
  const seen = new Set<string>()
  grid.forEach((row, rowIdx) => {
    const value = row[col]
    if (value === undefined || seen.has(value.key)) return
    seen.add(value.key)
    const criteria: PlacedCell[][] = []
    const keys: string[] = []
    for (let r = rowIdx; r < grid.length && grid[r]![col] === value; r += 1) {
      const leads = [...new Set(grid[r]!.slice(0, leadCols).filter((cell): cell is PlacedCell => cell !== undefined && cell !== value))]
      const key = leads.map((cell) => cell.key).join('+')
      if (leads.length === 0 || keys.includes(key)) continue
      keys.push(key)
      criteria.push(leads)
    }
    const key = keys.join('|')
    const last = entries.at(-1)
    if (key !== '' && last?.key === key) last.values.push(value)
    else entries.push({ key: key === '' ? value.key : key, criteria, values: [value] })
  })
  return entries
}

function headOfColumn(props: CompareCardsProps, col: number): ReactNode {
  let start = 0
  for (const view of props.headerCells ?? []) {
    const end = start + (view.colSpan ?? 1)
    if (col < end) return view.content
    start = end
  }
  return renderInlineEmphasis(props.headers[col] ?? '')
}

function groupOfColumn(groups: readonly BookTableColumnGroup[] | undefined, col: number): BookTableColumnGroup | undefined {
  let start = 0
  for (const group of groups ?? []) {
    start += group.span
    if (col < start) return group.label.trim() === '' ? undefined : group
  }
  return undefined
}

/** A compare table on a narrow screen: one card for each printed column, every entry under the criteria its row starts with. */
export function CompareCards(props: CompareCardsProps): ReactNode {
  const { headers, headColumns, caption, badge, audioCue, footnote, translationLang } = props
  let leadCols = headColumns
  while (leadCols < headers.length && isBlankHead(headers[leadCols])) leadCols += 1
  const grid = placeCells(props)
  const valueTexts = grid.flatMap((row) => row.slice(leadCols)).map((cell) => stripInlineEmphasis(cell?.text ?? '').trim())
  const isShort = leadCols > 0 && valueTexts.every((text) => text !== '' && textEm(text) <= PHRASE_ROW_EM)
  return (
    <div data-kgiu-compare-stacked="true" data-kgiu-compare-lead={String(leadCols)} data-compare-entry={isShort ? 'beside' : 'above'} className="flex flex-col gap-3 sm:hidden">
      {caption || badge || audioCue ? (
        <div data-compare-card-caption="" className="flex flex-wrap items-center justify-between gap-2 font-semibold">
          {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
          {badge ? <span className="text-xs font-medium">{renderInlineEmphasis(badge)}</span> : null}
          {audioCue}
        </div>
      ) : null}
      {headers.slice(leadCols).map((_, offset) => {
        const col = leadCols + offset
        const group = groupOfColumn(props.columnGroups, col)
        return (
          <div key={col} data-kgiu-compare-stack-col={String(col + 1)} className="kgiu-compare-stack-card overflow-hidden border border-[var(--kgiu-table-edge)] bg-[var(--eb-paper)]">
            <div className="kgiu-compare-stack-head border-b border-[var(--kgiu-table-edge)] px-3 py-2 text-center font-semibold">
              {group ? (
                <div data-compare-card-group="">
                  <PrintedRun explanationLang={group.explanationLang}>{renderInlineEmphasis(group.label)}</PrintedRun>
                  {group.translated ? <span lang={translationLang} className="eb-muted-ink block text-xs font-normal">{renderInlineEmphasis(group.translated)}</span> : null}
                </div>
              ) : null}
              <div data-compare-card-head="">{headOfColumn(props, col)}</div>
            </div>
            <dl className="kgiu-compare-stack-body m-0 divide-y divide-dotted divide-[var(--kgiu-table-edge)]">
              {cardEntries(grid, col, leadCols).map((entry) => (
                <div key={entry.key} data-compare-card-entry="">
                  {entry.criteria.length > 0 ? (
                    <dt className="flex flex-col gap-1 px-3 py-1.5 font-semibold">
                      {entry.criteria.map((leads, idx) => (
                        <div key={idx} data-compare-criteria="" className="flex flex-wrap items-baseline gap-x-2">
                          {leads.map((lead) => <div key={lead.key} data-compare-criterion="">{lead.content}</div>)}
                        </div>
                      ))}
                    </dt>
                  ) : null}
                  <dd className="m-0 flex flex-col gap-2.5 px-3 py-2.5 text-left">
                    {entry.values.map((value) => <div key={value.key} data-compare-card-value="">{value.content}</div>)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )
      })}
      {footnote ? <p className="text-xs text-muted-foreground">{typeof footnote === 'string' ? renderInlineEmphasis(footnote) : footnote}</p> : null}
    </div>
  )
}
