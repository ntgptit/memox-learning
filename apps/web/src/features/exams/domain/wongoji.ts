export const WONGOJI_COLS = 20
export const WRITING_MAX_BODY_CHARS = 2000

export type WongojiCellKind = 'char' | 'space' | 'indent' | 'punct' | 'open' | 'pair' | 'empty'

export interface WongojiCell {
  text: string
  kind: WongojiCellKind
}

export type WritingZone = 'short' | 'optimal' | 'over'

export interface WritingTarget {
  minChars: number
  maxChars: number
}

export interface WongojiSheet {
  rows: WongojiCell[][]
  rowEnds: number[]
  charCount: number
  paragraphCount: number
  zone: WritingZone
  minChars: number
  maxChars: number
}

const CLOSING = /^[.,!?;:·…”’)\]}」』〉》]$/u
const OPENING = /^[“‘([{「『〈《]$/u
const STRAIGHT_QUOTE = /^['"]$/
const CLOSING_QUOTE = /^[”’'"」』]$/u
const SHARES_CELL_WITH_QUOTE = /^[.,]$/
const PAIRED = /^[a-z0-9]$/
const DOTS_PER_CELL = 3

const graphemeSegmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null

export function wongojiGraphemes(line: string): string[] {
  if (graphemeSegmenter === null) return [...line]
  return Array.from(graphemeSegmenter.segment(line), (part) => part.segment)
}

function opensQuote(previous: string | undefined, next: string | undefined): boolean {
  if (next === undefined || next === ' ') return false
  return previous === undefined || previous === ' ' || OPENING.test(previous) || STRAIGHT_QUOTE.test(previous)
}

function dotsFrom(chars: readonly string[], start: number): number {
  let count = 0
  while (chars[start + count] === '.' && count < DOTS_PER_CELL) count += 1
  return count
}

function cellsOfLine(line: string): WongojiCell[] {
  const chars = wongojiGraphemes(line)
  const cells: WongojiCell[] = []
  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] ?? ''
    const next = chars[index + 1]
    if (char === ' ') cells.push({ text: ' ', kind: 'space' })
    else if (OPENING.test(char) || (STRAIGHT_QUOTE.test(char) && opensQuote(chars[index - 1], next))) cells.push({ text: char, kind: 'open' })
    else if (dotsFrom(chars, index) === DOTS_PER_CELL) {
      cells.push({ text: '.'.repeat(DOTS_PER_CELL), kind: 'punct' })
      index += DOTS_PER_CELL - 1
    } else if (SHARES_CELL_WITH_QUOTE.test(char) && next !== undefined && CLOSING_QUOTE.test(next)) {
      cells.push({ text: `${char}${next}`, kind: 'punct' })
      index += 1
    } else if (CLOSING.test(char) || STRAIGHT_QUOTE.test(char)) cells.push({ text: char, kind: 'punct' })
    else if (PAIRED.test(char) && next !== undefined && PAIRED.test(next)) {
      cells.push({ text: `${char}${next}`, kind: 'pair' })
      index += 1
    } else cells.push({ text: char, kind: 'char' })
  }
  return cells
}

const EMPTY: WongojiCell = { text: '', kind: 'empty' }

function addToLastCell(row: WongojiCell[], mark: WongojiCell): void {
  const last = row[WONGOJI_COLS - 1]
  if (last === undefined) return
  row[WONGOJI_COLS - 1] = last.kind === 'space' ? mark : { text: `${last.text}${mark.text}`, kind: last.kind }
}

function takeOpeningMarksAtRowEnd(row: WongojiCell[]): WongojiCell[] {
  let start = row.length
  while (row[start - 1]?.kind === 'open') start -= 1
  if (start === 0) return []
  const marks = row.slice(start)
  row.fill(EMPTY, start)
  return marks
}

function layParagraph(cells: readonly WongojiCell[], rows: WongojiCell[][]): void {
  let row: WongojiCell[] = [{ text: '', kind: 'indent' }]
  for (const cell of cells) {
    if (row.length === WONGOJI_COLS) {
      if (cell.kind === 'space') continue
      if (cell.kind === 'punct') {
        addToLastCell(row, cell)
        continue
      }
      rows.push(row)
      row = []
    }
    row.push(cell)
    if (cell.kind === 'open' && row.length === WONGOJI_COLS) {
      const moved = takeOpeningMarksAtRowEnd(row)
      rows.push(row)
      row = moved
    }
  }
  rows.push(row)
}

export function normalizeWritingBody(body: string): string {
  return body.normalize('NFC').replace(/\r\n?/g, '\n')
}

export function writingBodyLength(body: string): number {
  return [...normalizeWritingBody(body)].length
}

export function writingZone(charCount: number, target: WritingTarget): WritingZone {
  if (charCount < target.minChars) return 'short'
  if (charCount > target.maxChars) return 'over'
  return 'optimal'
}

export function writingParagraphs(body: string): string[] {
  return normalizeWritingBody(body)
    .split('\n')
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph !== '')
}

function layoutRows(body: string): WongojiCell[][] {
  const rows: WongojiCell[][] = []
  for (const paragraph of writingParagraphs(body)) layParagraph(cellsOfLine(paragraph), rows)
  return rows
}

export function wongojiCellCount(body: string): number {
  return layoutRows(body).reduce((sum, row) => sum + row.length, 0)
}

export function layoutWongoji(body: string, target: WritingTarget): WongojiSheet {
  const used = layoutRows(body)
  const rowEnds: number[] = []
  for (const row of used) rowEnds.push((rowEnds.at(-1) ?? 0) + row.length)
  const charCount = rowEnds.at(-1) ?? 0
  const rows = used.map((row) => [...row, ...Array.from({ length: WONGOJI_COLS - row.length }, () => EMPTY)])
  return { rows, rowEnds, charCount, paragraphCount: writingParagraphs(body).length, zone: writingZone(charCount, target), minChars: target.minChars, maxChars: target.maxChars }
}
