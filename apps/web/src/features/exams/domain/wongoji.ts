export const WONGOJI_COLS = 20
export const WRITING_MAX_BODY_CHARS = 2000

export type WongojiCellKind = 'char' | 'space' | 'indent' | 'punct' | 'pair' | 'empty'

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
  charCount: number
  cellCount: number
  paragraphCount: number
  zone: WritingZone
  minChars: number
  maxChars: number
}

const PUNCTUATION = /^[.,!?;:·…'"“”‘’()]$/u
const PAIRED = /^[a-z0-9]$/

const graphemeSegmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null

export function wongojiGraphemes(line: string): string[] {
  if (graphemeSegmenter === null) return [...line]
  return Array.from(graphemeSegmenter.segment(line), (part) => part.segment)
}

function cellsOfLine(line: string): WongojiCell[] {
  const chars = wongojiGraphemes(line)
  const cells: WongojiCell[] = []
  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] ?? ''
    const next = chars[index + 1]
    if (char === ' ') cells.push({ text: ' ', kind: 'space' })
    else if (PUNCTUATION.test(char)) cells.push({ text: char, kind: 'punct' })
    else if (PAIRED.test(char) && next !== undefined && PAIRED.test(next)) {
      cells.push({ text: `${char}${next}`, kind: 'pair' })
      index += 1
    } else cells.push({ text: char, kind: 'char' })
  }
  return cells
}

const EMPTY: WongojiCell = { text: '', kind: 'empty' }

function layParagraph(cells: readonly WongojiCell[], rows: WongojiCell[][]): void {
  let row: WongojiCell[] = [{ text: '', kind: 'indent' }]
  for (const cell of cells) {
    if (row.length === WONGOJI_COLS) {
      const last = row[WONGOJI_COLS - 1]
      if (cell.kind === 'punct' && last !== undefined && last.kind !== 'punct') {
        row[WONGOJI_COLS - 1] = { text: `${last.text}${cell.text}`, kind: last.kind }
        continue
      }
      rows.push(row)
      row = []
      if (cell.kind === 'space') continue
    }
    row.push(cell)
  }
  rows.push(row)
}

export function normalizeWritingBody(body: string): string {
  return body.normalize('NFC').replace(/\r\n?/g, '\n')
}

export function writingCharCount(body: string): number {
  return [...normalizeWritingBody(body).replace(/\n/g, '')].length
}

export function writingZone(charCount: number, target: WritingTarget): WritingZone {
  if (charCount < target.minChars) return 'short'
  if (charCount > target.maxChars) return 'over'
  return 'optimal'
}

export function writingParagraphs(body: string): string[] {
  return normalizeWritingBody(body)
    .split('\n')
    .map((paragraph) => paragraph.replace(/^[ \t]+/, '').replace(/[ \t]+$/, ''))
    .filter((paragraph) => paragraph !== '')
}

export function layoutWongoji(body: string, target: WritingTarget): WongojiSheet {
  const paragraphs = writingParagraphs(body)
  const rows: WongojiCell[][] = []
  for (const paragraph of paragraphs) layParagraph(cellsOfLine(paragraph), rows)
  const cellCount = rows.reduce((sum, row) => sum + row.length, 0)
  const padded = rows.map((row) => [...row, ...Array.from({ length: WONGOJI_COLS - row.length }, () => EMPTY)])
  const charCount = writingCharCount(body)
  return { rows: padded, charCount, cellCount, paragraphCount: paragraphs.length, zone: writingZone(charCount, target), minChars: target.minChars, maxChars: target.maxChars }
}
