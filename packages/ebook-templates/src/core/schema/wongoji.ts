import { parseInlineNodes, type InlineNode } from './inline-text.ts'

export const WONGOJI_COLS = 20

export interface WongojiCell {
  text: string
  anchorIds?: string[]
}

interface TaggedGrapheme {
  ch: string
  anchorIds: string[]
}

const HANGING_PUNCT_RE = /^[.,!?)'’”」』]$/
const PAIR_AFTER_PERIOD_RE = /^['’”」』]$/
const ASCII_DIGIT_RE = /^[0-9]$/
const ASCII_LOWER_RE = /^[a-z]$/

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

export function splitWongojiGraphemes(text: string): string[] {
  if (graphemeSegmenter !== null) {
    return Array.from(graphemeSegmenter.segment(text), (entry) => entry.segment)
  }
  return Array.from(text)
}

function collectTaggedGraphemes(
  nodes: readonly InlineNode[],
  activeAnchors: readonly string[],
  emittedAnchors: Set<string>,
  out: TaggedGrapheme[],
): void {
  for (const node of nodes) {
    if (node.kind === 'badge') continue
    if (node.kind === 'blank') {
      const chars = splitWongojiGraphemes(node.label ? ` ${node.label} ` : '   ')
      for (const ch of chars) {
        const fresh = activeAnchors.filter((id) => !emittedAnchors.has(id))
        for (const id of fresh) emittedAnchors.add(id)
        out.push({ ch, anchorIds: fresh })
      }
      continue
    }
    if (node.kind === 'text') {
      for (const ch of splitWongojiGraphemes(node.text)) {
        const fresh = activeAnchors.filter((id) => !emittedAnchors.has(id))
        for (const id of fresh) emittedAnchors.add(id)
        out.push({ ch, anchorIds: fresh })
      }
      continue
    }
    if (node.kind === 'anchor') {
      const nextAnchors = [...activeAnchors, `inline:${node.anchorId}`]
      collectTaggedGraphemes(node.children, nextAnchors, emittedAnchors, out)
      continue
    }
    collectTaggedGraphemes(node.children, activeAnchors, emittedAnchors, out)
  }
}

function packTaggedCells(graphemes: readonly TaggedGrapheme[]): WongojiCell[] {
  const cells: WongojiCell[] = []
  let idx = 0
  while (idx < graphemes.length) {
    const curr = graphemes[idx]!
    const next = graphemes[idx + 1]
    if (next !== undefined) {
      const pairDigits = ASCII_DIGIT_RE.test(curr.ch) && ASCII_DIGIT_RE.test(next.ch)
      const pairDigitComma = ASCII_DIGIT_RE.test(curr.ch) && (next.ch === ',' || next.ch === '.')
      const pairLowerLatin = ASCII_LOWER_RE.test(curr.ch) && ASCII_LOWER_RE.test(next.ch)
      const pairPeriodQuote =
        (curr.ch === '.' || curr.ch === ',' || curr.ch === '!' || curr.ch === '?') && PAIR_AFTER_PERIOD_RE.test(next.ch)
      if (pairDigits || pairDigitComma || pairLowerLatin || pairPeriodQuote) {
        const combinedAnchors = [...curr.anchorIds, ...next.anchorIds]
        cells.push({
          text: curr.ch + next.ch,
          anchorIds: combinedAnchors.length > 0 ? combinedAnchors : undefined,
        })
        idx += 2
        continue
      }
    }
    cells.push({
      text: curr.ch,
      anchorIds: curr.anchorIds.length > 0 ? curr.anchorIds : undefined,
    })
    idx += 1
  }
  return cells
}

function wrapWongojiCells(cells: readonly WongojiCell[]): WongojiCell[][] {
  if (cells.length === 0) {
    return [Array.from({ length: WONGOJI_COLS }, () => ({ text: '' }))]
  }

  const rows: WongojiCell[][] = []
  let current: WongojiCell[] = []
  let isFirstRowOfParagraph = true
  let carriedAnchors: string[] = []

  for (let idx = 0; idx < cells.length; idx += 1) {
    const rawCell = cells[idx]!
    const cell: WongojiCell =
      carriedAnchors.length > 0
        ? {
            text: rawCell.text,
            anchorIds: [...carriedAnchors, ...(rawCell.anchorIds ?? [])],
          }
        : rawCell

    if (current.length === 0 && !isFirstRowOfParagraph && cell.text === ' ') {
      carriedAnchors = cell.anchorIds ? [...cell.anchorIds] : []
      continue
    }
    if (current.length === WONGOJI_COLS) {
      if (HANGING_PUNCT_RE.test(cell.text)) {
        const prev = current[WONGOJI_COLS - 1]!
        const mergedAnchors = [...(prev.anchorIds ?? []), ...(cell.anchorIds ?? [])]
        current[WONGOJI_COLS - 1] = {
          text: prev.text + cell.text,
          anchorIds: mergedAnchors.length > 0 ? mergedAnchors : undefined,
        }
        carriedAnchors = []
        continue
      }
      rows.push(current)
      current = []
      isFirstRowOfParagraph = false
      if (cell.text === ' ') {
        carriedAnchors = cell.anchorIds ? [...cell.anchorIds] : []
        continue
      }
    }
    carriedAnchors = []
    current.push(cell)
  }

  if (current.length > 0 || rows.length === 0) {
    while (current.length < WONGOJI_COLS) current.push({ text: '' })
    rows.push(current)
  }
  return rows
}

function splitTaggedParagraphs(tagged: readonly TaggedGrapheme[]): TaggedGrapheme[][] {
  const paragraphs: TaggedGrapheme[][] = [[]]
  let pendingAnchors: string[] = []
  for (const item of tagged) {
    if (item.ch === '\n') {
      if (item.anchorIds.length > 0) pendingAnchors = [...pendingAnchors, ...item.anchorIds]
      paragraphs.push([])
    } else if (pendingAnchors.length > 0) {
      paragraphs[paragraphs.length - 1]!.push({
        ch: item.ch,
        anchorIds: [...pendingAnchors, ...item.anchorIds],
      })
      pendingAnchors = []
    } else {
      paragraphs[paragraphs.length - 1]!.push(item)
    }
  }
  if (pendingAnchors.length > 0) {
    paragraphs[paragraphs.length - 1]!.push({ ch: ' ', anchorIds: pendingAnchors })
  }
  return paragraphs
}

export function buildWongojiModelRows(raw: string, minRows: number): WongojiCell[][] {
  const normalized = raw.replace(/\r\n?/g, '\n')
  const emittedAnchors = new Set<string>()
  const allTagged: TaggedGrapheme[] = []
  collectTaggedGraphemes(parseInlineNodes(normalized), [], emittedAnchors, allTagged)
  const paragraphs = splitTaggedParagraphs(allTagged)
  const rows: WongojiCell[][] = []
  let carriedAcrossBlankParagraphs: string[] = []

  for (const para of paragraphs) {
    const trimmed = [...para]
    let leadingAnchors: string[] = [...carriedAcrossBlankParagraphs]
    while (trimmed.length > 0 && trimmed[0]!.ch === ' ') {
      leadingAnchors = [...leadingAnchors, ...trimmed[0]!.anchorIds]
      trimmed.shift()
    }
    if (trimmed.length === 0) {
      carriedAcrossBlankParagraphs = leadingAnchors
      rows.push(Array.from({ length: WONGOJI_COLS }, () => ({ text: '' })))
      continue
    }
    carriedAcrossBlankParagraphs = []
    if (leadingAnchors.length > 0) {
      trimmed[0] = { ch: trimmed[0]!.ch, anchorIds: [...leadingAnchors, ...trimmed[0]!.anchorIds] }
    }
    const cells: WongojiCell[] = [{ text: ' ' }, ...packTaggedCells(trimmed)]
    rows.push(...wrapWongojiCells(cells))
  }

  const targetRows = Math.max(minRows, rows.length, carriedAcrossBlankParagraphs.length > 0 ? 1 : 0)
  while (rows.length < targetRows) {
    rows.push(Array.from({ length: WONGOJI_COLS }, () => ({ text: '' })))
  }
  if (carriedAcrossBlankParagraphs.length > 0 && rows.length > 0) {
    const targetRow = rows[rows.length - 1]!
    const existing = targetRow[0]!
    targetRow[0] = {
      ...existing,
      anchorIds: [...(existing.anchorIds ?? []), ...carriedAcrossBlankParagraphs],
    }
  }
  return rows
}

export function countWongojiPackedRows(raw: string): number {
  return buildWongojiModelRows(raw, 0).length
}
