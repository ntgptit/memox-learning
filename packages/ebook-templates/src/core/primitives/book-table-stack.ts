import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { stripInlineEmphasis } from './book-inline-text.tsx'

export type BookTableCellSize = 'short' | 'half' | 'long'

export interface BookTableColumn {
  label: string
  size: BookTableCellSize
}

const SHORT_TEXT = 6
const HALF_TEXT = 14
const CALENDAR_DAY = /^[일월화수목금토](요일)?$/

export function sizeOfTexts(texts: readonly string[]): BookTableCellSize {
  const longest = Math.max(0, ...texts.map((text) => text.trim().length))
  if (longest <= SHORT_TEXT) return 'short'
  return longest <= HALF_TEXT ? 'half' : 'long'
}

export function tableColumns(
  headers: readonly string[],
  sizeOfColumn: (colIdx: number) => BookTableCellSize,
  columnGroups?: readonly { label: string; span: number }[],
): readonly BookTableColumn[] {
  const groupLabels = (columnGroups ?? []).flatMap((group) => Array.from({ length: group.span }, () => group.label))
  return headers.map((header, colIdx) => ({
    label: [groupLabels[colIdx], header].flatMap((text) => stripInlineEmphasis(text) || []).join(' · '),
    size: sizeOfColumn(colIdx),
  }))
}

export function stackedCellProps(column: BookTableColumn | undefined, colIdx: number) {
  return {
    'data-col-title': colIdx === 0 ? '' : undefined,
    'data-col-label': column?.label || undefined,
    'data-col-size': column?.size,
  }
}

export function isCalendarTable(headers: readonly string[]): boolean {
  return headers.length === 7 && headers.every((header) => CALENDAR_DAY.test(header.trim()))
}

export type BookTableFit = 'compact' | 'stacked'

const FIT_ATTRIBUTE = 'data-table-fit'

function measureFit(frame: HTMLElement): BookTableFit | undefined {
  const rendered = frame.getAttribute(FIT_ATTRIBUTE)
  const isTooWide = () => frame.scrollWidth > frame.clientWidth + 1
  frame.removeAttribute(FIT_ATTRIBUTE)
  let fit: BookTableFit | undefined
  if (isTooWide()) {
    frame.setAttribute(FIT_ATTRIBUTE, 'compact')
    fit = isTooWide() ? 'stacked' : 'compact'
  }
  if (rendered === null) frame.removeAttribute(FIT_ATTRIBUTE)
  else frame.setAttribute(FIT_ATTRIBUTE, rendered)
  return fit
}

export function useTableFit(): { frameRef: RefObject<HTMLDivElement | null>; frameProps: { 'data-table-fit'?: BookTableFit } } {
  const frameRef = useRef<HTMLDivElement | null>(null)
  const [fit, setFit] = useState<BookTableFit | undefined>(undefined)
  useLayoutEffect(() => {
    const frame = frameRef.current
    const table = frame?.querySelector('table')
    if (!frame || !table || typeof ResizeObserver === 'undefined') return
    const measure = () => setFit(measureFit(frame))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    observer.observe(table)
    return () => observer.disconnect()
  }, [])
  return { frameRef, frameProps: { 'data-table-fit': fit } }
}
