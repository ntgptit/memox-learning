import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import { renderInlineEmphasis, stripInlineEmphasis } from './book-inline-text.tsx'
import { BookTableColumnGroupRow, type BookTableColumnGroup } from './book-table-groups.tsx'

function ScrollableTableBox({
  ariaLabel,
  measureKey,
  children,
}: {
  ariaLabel: string
  measureKey?: string
  children: ReactNode
}): ReactNode {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const mountedKeyRef = useRef(measureKey)
  const [cue, setCue] = useState<{ left: boolean; right: boolean }>({ left: false, right: false })

  const measure = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const overflow = el.scrollWidth - el.clientWidth
    const left = el.scrollLeft > 2
    const right = overflow > 2 && el.scrollLeft < overflow - 2
    setCue((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (typeof ResizeObserver === 'undefined') {
      measure()
      return
    }
    const frame = { id: 0 }
    const schedule = (entries: ResizeObserverEntry[]) => {
      if (!entries.some((entry) => entry.contentRect.width > 0)) return
      if (frame.id !== 0) cancelAnimationFrame(frame.id)
      frame.id = requestAnimationFrame(() => {
        frame.id = 0
        measure()
      })
    }
    const ro = new ResizeObserver(schedule)
    ro.observe(el)
    const table = el.querySelector('table')
    if (table) ro.observe(table)
    return () => {
      if (frame.id !== 0) cancelAnimationFrame(frame.id)
      ro.disconnect()
    }
  }, [measure])

  useEffect(() => {
    if (mountedKeyRef.current === measureKey) return
    mountedKeyRef.current = measureKey
    const id = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(id)
  }, [measure, measureKey])

  return (
    <div
      data-scroll-left={cue.left ? 'true' : undefined}
      data-scroll-right={cue.right ? 'true' : undefined}
      className="eb-cue-table-scroll-wrap relative"
    >
      <div
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        onScroll={measure}
        className="eb-cue-table-scroll overflow-x-auto rounded-xl border border-border"
      >
        {children}
      </div>
    </div>
  )
}

export interface CueTableHeaderCellView {
  content: ReactNode
  colSpan?: number
  tone?: string
}

export interface CueTableCellMeta {
  rowSpan?: number
  colSpan?: number
  tone?: string
}

export interface DefaultCueTableProps {
  caption?: string
  badge?: string
  footnote?: string
  audioCue?: ReactNode
  appearance?: string
  headers: readonly string[]
  headerCells?: readonly CueTableHeaderCellView[]
  rows: readonly (readonly ReactNode[])[]
  columnGroups?: readonly BookTableColumnGroup[]
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  cellMeta?: readonly (readonly CueTableCellMeta[])[]
  headerHidden?: boolean
  rowHeader?: boolean
  headerColumns?: number
  cellEmpty?: readonly (readonly boolean[])[]
  translationLang?: string
  fallbackLabel: string
}

interface RepeatingGroupPlan {
  leadCols: number
  groups: ReadonlyArray<{ label: string; translated?: string; startCol: number; span: number }>
}

export function detectRepeatingColumnGroups(
  headers: readonly string[],
  columnGroups?: readonly BookTableColumnGroup[],
  hasExplicitSpans = false,
): RepeatingGroupPlan | null {
  if (hasExplicitSpans || columnGroups === undefined || columnGroups.length < 2) return null
  const first = columnGroups[0]!
  const leadCols = first.label.trim().length === 0 && first.span === 1 ? 1 : 0
  const repeated = leadCols === 1 ? columnGroups.slice(1) : columnGroups
  if (repeated.length < 2) return null
  const span = repeated[0]!.span
  if (span < 1 || repeated.some((g) => g.span !== span || g.label.trim().length === 0)) return null
  let cursor = leadCols
  const slices: Array<{ label: string; translated?: string; startCol: number; span: number; subHeaders: string[] }> = []
  for (const g of repeated) {
    slices.push({
      label: g.label,
      translated: g.translated,
      startCol: cursor,
      span: g.span,
      subHeaders: headers.slice(cursor, cursor + g.span),
    })
    cursor += g.span
  }
  const ref = slices[0]!.subHeaders
  const identicalHeaders = slices.every(
    (s) => s.subHeaders.length === ref.length && s.subHeaders.every((h, i) => h === ref[i]),
  )
  if (!identicalHeaders && span < 2) return null
  return {
    leadCols,
    groups: slices.map(({ label, translated, startCol, span: groupSpan }) => ({ label, translated, startCol, span: groupSpan })),
  }
}

function computeRealColumns(
  rows: readonly (readonly ReactNode[])[],
  numCols: number,
  firstCellSpans?: readonly number[],
  secondCellSpans?: readonly number[],
  cellMeta?: readonly (readonly CueTableCellMeta[])[],
): number[][] {
  const occupied: boolean[][] = Array.from({ length: rows.length }, () =>
    Array.from({ length: numCols }, () => false),
  )
  const result: number[][] = []
  for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
    const cells = rows[rIdx]!
    const rowCols: number[] = []
    let col = 0
    const span0 = firstCellSpans?.[rIdx] ?? 1
    const span1 = secondCellSpans?.[rIdx] ?? 1
    for (let cIdx = 0; cIdx < cells.length; cIdx += 1) {
      if ((cIdx === 0 && span0 === 0) || (cIdx === 1 && span1 === 0)) {
        rowCols.push(-1)
        continue
      }
      while (col < numCols && occupied[rIdx]![col]) col += 1
      const assigned = col
      const meta = cellMeta?.[rIdx]?.[cIdx]
      const rs =
        meta?.rowSpan && meta.rowSpan > 1
          ? meta.rowSpan
          : cIdx === 0 && span0 > 1
            ? span0
            : cIdx === 1 && span1 > 1
              ? span1
              : 1
      const cs = meta?.colSpan && meta.colSpan > 1 ? meta.colSpan : 1
      for (let r = rIdx; r < Math.min(rows.length, rIdx + rs); r += 1) {
        for (let c = assigned; c < Math.min(numCols, assigned + cs); c += 1) {
          occupied[r]![c] = true
        }
      }
      col = assigned + cs
      rowCols.push(assigned)
    }
    result.push(rowCols)
  }
  return result
}

export function DefaultCueTable({
  caption,
  badge,
  footnote,
  audioCue,
  appearance,
  headers,
  headerCells,
  rows,
  columnGroups,
  firstCellSpans,
  secondCellSpans,
  cellMeta,
  headerHidden = false,
  rowHeader = false,
  headerColumns,
  cellEmpty,
  translationLang,
  fallbackLabel,
}: DefaultCueTableProps): ReactNode {
  const label = caption ?? fallbackLabel
  const headerColCount = headerColumns !== undefined ? headerColumns : rowHeader ? 1 : 0
  const hasExplicitSpans =
    cellMeta?.some((row) => row.some((meta) => (meta.rowSpan ?? 1) > 1 || (meta.colSpan ?? 1) > 1)) ?? false
  const hasRowGroups = (firstCellSpans !== undefined && firstCellSpans.some((s) => s !== 1)) ||
    (secondCellSpans !== undefined && secondCellSpans.some((s) => s !== 1))
  const repeatingPlan = hasRowGroups
    ? null
    : detectRepeatingColumnGroups(headers, columnGroups, hasExplicitSpans)

  const realCols = computeRealColumns(rows, headers.length, firstCellSpans, secondCellSpans, cellMeta)
  const rowHasMergedSubgroupBelow: boolean[] = rows.map((_, rIdx) => {
    if (rIdx >= rows.length - 1) return false
    const rowMeta = cellMeta?.[rIdx]
    const nextMeta = cellMeta?.[rIdx + 1]
    const span1 = secondCellSpans?.[rIdx] ?? 1
    if (span1 > 1) return true
    if (rowMeta?.some((m, cIdx) => {
      const col = realCols[rIdx]?.[cIdx] ?? cIdx
      return col >= 1 && (m.rowSpan ?? 1) > 1
    })) {
      return true
    }
    const nextCols = realCols[rIdx + 1] ?? []
    const col1CoveredByEarlierRow = headerColCount >= 2 && !nextCols.includes(1)
    if (col1CoveredByEarlierRow) return true
    void nextMeta
    return false
  })

  const renderDesktopTable = (wrapperClassName: string) => (
    <div className={wrapperClassName}>
      <ScrollableTableBox ariaLabel={stripInlineEmphasis(label)} measureKey={translationLang}>
        <table
          data-sticky-first-col={repeatingPlan === null && !hasExplicitSpans ? 'true' : undefined}
          data-has-col-groups={columnGroups && columnGroups.length > 0 ? 'true' : undefined}
          className={`w-full border-collapse text-left text-sm ${
            repeatingPlan === null && !hasExplicitSpans ? 'eb-cue-table-sticky' : ''
          }`}
        >
          {caption || badge ? (
            <caption className="border-b border-border bg-muted/40 px-3 py-2 text-left font-semibold text-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
                <div className="flex flex-wrap items-center gap-2">
                  {badge ? <span className="text-xs font-medium text-muted-foreground">{renderInlineEmphasis(badge)}</span> : null}
                  {audioCue}
                </div>
              </div>
            </caption>
          ) : null}
          <thead>
            <BookTableColumnGroupRow
              groups={columnGroups}
              translationLang={translationLang}
              rowClassName="border-b border-border bg-muted/50"
              cellClassName="whitespace-nowrap px-3 py-2 font-semibold text-foreground"
            />
            <tr className={headerHidden ? 'sr-only' : 'border-b border-border bg-muted/50'}>
              {headerCells
                ? headerCells.map((hc, idx) => (
                    <th
                      key={`hc-${String(idx)}`}
                      scope="col"
                      colSpan={hc.colSpan && hc.colSpan > 1 ? hc.colSpan : undefined}
                      data-cell-tone={hc.tone}
                      className="whitespace-nowrap px-3 py-2 font-semibold text-foreground"
                    >
                      {hc.content}
                    </th>
                  ))
                : headers.map((header, idx) => (
                    <th key={`${header}-${String(idx)}`} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">
                      {renderInlineEmphasis(header)}
                    </th>
                  ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rowIdx) => {
              const span0 = firstCellSpans?.[rowIdx] ?? 1
              const span1 = secondCellSpans?.[rowIdx] ?? 1
              const rowMeta = cellMeta?.[rowIdx]
              return (
                <tr key={rowIdx} data-group-mid={rowHasMergedSubgroupBelow[rowIdx] ? 'true' : undefined} className="border-b border-border last:border-b-0">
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
                    if (isRowHead) {
                      return (
                        <th
                          key={cellIdx}
                          scope={rowSpan !== undefined && rowSpan > 1 ? 'rowgroup' : 'row'}
                          rowSpan={rowSpan}
                          colSpan={colSpan}
                          data-row-header="true"
                          data-row-header-col={realCol > 0 ? String(realCol) : undefined}
                          data-cell-tone={meta?.tone}
                          className="px-3 py-2 text-left font-semibold text-foreground"
                        >
                          {cell}
                        </th>
                      )
                    }
                    return (
                      <td
                        key={cellIdx}
                        rowSpan={rowSpan}
                        colSpan={colSpan}
                        data-cell-tone={meta?.tone}
                        className="px-3 py-2 text-foreground"
                      >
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
          <div data-mobile-group-stack="true" className="flex flex-col gap-3 sm:hidden">
            {caption || badge ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-foreground">
                {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
                <div className="flex flex-wrap items-center gap-2">
                  {badge ? <span className="text-xs font-medium text-muted-foreground">{renderInlineEmphasis(badge)}</span> : null}
                  {audioCue}
                </div>
              </div>
            ) : null}
            {repeatingPlan.groups.map((group, gIdx) => {
              const colIndices = [
                ...(repeatingPlan.leadCols === 1 ? [0] : []),
                ...Array.from({ length: group.span }, (_, i) => group.startCol + i),
              ]
              const visibleRowIndices = rows
                .map((_, rIdx) => rIdx)
                .filter((rIdx) => !cellEmpty || colIndices.some((ci) => cellEmpty[rIdx]?.[ci] !== true))
              return (
                <div
                  key={`mg-${String(gIdx)}`}
                  tabIndex={0}
                  role="region"
                  aria-label={`${stripInlineEmphasis(label)} ${stripInlineEmphasis(group.label)}`.trim()}
                  className="eb-cue-table-scroll overflow-x-auto rounded-xl border border-border"
                >
                  <div className="eb-cue-mobile-group-head border-b border-border bg-muted/50 px-3 py-2 text-sm font-semibold text-foreground">
                    <span>{renderInlineEmphasis(group.label)}</span>
                    {group.translated ? (
                      <span lang={translationLang} className="eb-muted-ink ml-2 text-xs font-normal">
                        {renderInlineEmphasis(group.translated)}
                      </span>
                    ) : null}
                  </div>
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className={headerHidden ? 'sr-only' : undefined}>
                      <tr className="border-b border-border bg-muted/30">
                        {colIndices.map((ci) => (
                          <th key={`mh-${String(ci)}`} scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold text-foreground">
                            {headerCells?.[ci] ? headerCells[ci]!.content : renderInlineEmphasis(headers[ci] ?? '')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRowIndices.map((rIdx) => {
                        const cells = rows[rIdx]!
                        return (
                          <tr key={`mr-${String(rIdx)}`} className="border-b border-border last:border-b-0">
                            {colIndices.map((ci, pos) => {
                              const meta = cellMeta?.[rIdx]?.[ci]
                              if (headerColCount > 0 && pos === 0 && ci === 0) {
                                return (
                                  <th key={`mc-${String(ci)}`} scope="row" data-row-header="true" data-cell-tone={meta?.tone} className="px-3 py-2 text-left font-semibold text-foreground">
                                    {cells[ci]}
                                  </th>
                                )
                              }
                              return (
                                <td key={`mc-${String(ci)}`} data-cell-tone={meta?.tone} className="px-3 py-2 text-foreground">
                                  {cells[ci]}
                                </td>
                              )
                            })}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        renderDesktopTable('')
      )}
      {footnote ? <p className="text-xs text-muted-foreground">{renderInlineEmphasis(footnote)}</p> : null}
    </div>
  )
}
