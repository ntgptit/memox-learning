import { termsFromValue, type GlossaryTerm } from './story-glossary'

export type BlockKind = 'text' | 'heading' | 'quote' | 'image' | 'divider'
export type MarkType = 'bold' | 'italic'

export interface Mark {
  type: MarkType
  start: number
  length: number
}

export type StoryBlock =
  | { id: string; kind: 'text' | 'heading' | 'quote'; text: string; marks: Mark[]; translation?: string; terms?: GlossaryTerm[] }
  | { id: string; kind: 'image'; assetId: string; caption: string | null }
  | { id: string; kind: 'divider' }

export interface ParagraphRow {
  id: string
  chapter_id: string
  position: number
  kind: string
  body: string | { text?: unknown; marks?: unknown } | null
  asset_id: string | null
  caption: string | null
  translation?: string | null
  terms?: unknown
}

export interface TextSegment {
  text: string
  bold: boolean
  italic: boolean
  termId: string | null
}

const TEXT_KINDS: ReadonlySet<string> = new Set(['text', 'heading', 'quote'])

function parseBody(body: ParagraphRow['body']): { text?: unknown; marks?: unknown } {
  if (body === null) return {}
  if (typeof body !== 'string') return body
  try {
    const parsed = JSON.parse(body) as unknown
    return typeof parsed === 'object' && parsed !== null ? (parsed as { text?: unknown; marks?: unknown }) : {}
  } catch {
    return {}
  }
}

export function paragraphText(body: ParagraphRow['body']): string | null {
  const { text } = parseBody(body)
  return typeof text === 'string' ? text : null
}

function toMarks(value: unknown, textLength: number): Mark[] {
  if (!Array.isArray(value)) return []
  const marks: Mark[] = []
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const { type, start, length } = item as Record<string, unknown>
    if (type !== 'bold' && type !== 'italic') continue
    if (typeof start !== 'number' || typeof length !== 'number' || start < 0 || length < 1 || start + length > textLength) continue
    marks.push({ type, start, length })
  }
  return marks
}

export function blockFromRow(row: ParagraphRow): StoryBlock | null {
  if (TEXT_KINDS.has(row.kind)) {
    const body = parseBody(row.body)
    if (typeof body.text !== 'string') return null
    const block: StoryBlock = { id: row.id, kind: row.kind as 'text' | 'heading' | 'quote', text: body.text, marks: toMarks(body.marks, body.text.length) }
    const translation = typeof row.translation === 'string' ? row.translation.trim() : ''
    const terms = termsFromValue(row.terms, body.text.length)
    return { ...block, ...(translation === '' ? {} : { translation }), ...(terms.length === 0 ? {} : { terms }) }
  }
  if (row.kind === 'image') {
    if (row.asset_id === null) return null
    return { id: row.id, kind: 'image', assetId: row.asset_id, caption: row.caption }
  }
  if (row.kind === 'divider') return { id: row.id, kind: 'divider' }
  return null
}

export function positionedBlocksFromRows(rows: readonly ParagraphRow[]): { blocks: StoryBlock[]; positions: number[] } {
  const blocks: StoryBlock[] = []
  const positions: number[] = []
  for (const row of [...rows].sort((a, b) => a.position - b.position)) {
    const block = blockFromRow(row)
    if (block === null) continue
    blocks.push(block)
    positions.push(row.position)
  }
  return { blocks, positions }
}

export function blocksFromRows(rows: readonly ParagraphRow[]): StoryBlock[] {
  return positionedBlocksFromRows(rows).blocks
}

export function segmentText(text: string, marks: readonly Mark[], terms: readonly { id: string; start: number; length: number }[] = []): TextSegment[] {
  const cuts = new Set<number>([0, text.length])
  for (const range of [...marks, ...terms]) {
    cuts.add(range.start)
    cuts.add(range.start + range.length)
  }
  const points = [...cuts].filter((point) => point >= 0 && point <= text.length).sort((a, b) => a - b)
  const segments: TextSegment[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index] as number
    const to = points[index + 1] as number
    const covers = (type: MarkType) => marks.some((mark) => mark.type === type && mark.start <= from && mark.start + mark.length >= to)
    const term = terms.find((item) => item.start <= from && item.start + item.length >= to)
    segments.push({ text: text.slice(from, to), bold: covers('bold'), italic: covers('italic'), termId: term?.id ?? null })
  }
  return segments
}

export interface TextChunk {
  glued: boolean
  segments: TextSegment[]
}

function sliceSegments(segments: readonly TextSegment[], from: number, to: number): TextSegment[] {
  const sliced: TextSegment[] = []
  let at = 0
  for (const segment of segments) {
    const start = Math.max(from, at)
    const end = Math.min(to, at + segment.text.length)
    if (start < end) sliced.push({ ...segment, text: segment.text.slice(start - at, end - at) })
    at += segment.text.length
  }
  return sliced
}

const GLUE_STOP = /[\s。、，；：！？…—/]/u
const MAX_GLUE_HEAD = 2
const MAX_GLUE_TAIL = 4
const GRAPHEME_SEGMENTER = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null

interface Grapheme {
  start: number
  end: number
  text: string
}

function graphemesOf(text: string): Grapheme[] {
  const items: Grapheme[] = []
  if (GRAPHEME_SEGMENTER !== null) {
    for (const part of GRAPHEME_SEGMENTER.segment(text)) {
      items.push({ start: part.index, end: part.index + part.segment.length, text: part.segment })
    }
    return items
  }
  let at = 0
  for (const char of text) {
    items.push({ start: at, end: at + char.length, text: char })
    at += char.length
  }
  return items
}

export function gluedChunks(segments: readonly TextSegment[]): TextChunk[] {
  const text = segments.map((segment) => segment.text).join('')
  const termRanges: { from: number; to: number; termId: string }[] = []
  let at = 0
  for (const segment of segments) {
    const end = at + segment.text.length
    if (segment.termId !== null) {
      const last = termRanges[termRanges.length - 1]
      if (last !== undefined && last.termId === segment.termId && last.to === at) last.to = end
      else termRanges.push({ from: at, to: end, termId: segment.termId })
    }
    at = end
  }
  const graphemes = termRanges.length === 0 ? [] : graphemesOf(text)
  const spans: { from: number; to: number }[] = []
  for (const range of termRanges) {
    let first = 0
    while (first < graphemes.length && (graphemes[first] as Grapheme).end <= range.from) first += 1
    let last = first
    while (last + 1 < graphemes.length && (graphemes[last + 1] as Grapheme).start < range.to) last += 1
    let head = first
    let headSteps = 0
    while (head > 0 && headSteps < MAX_GLUE_HEAD && !GLUE_STOP.test((graphemes[head - 1] as Grapheme).text)) {
      head -= 1
      headSteps += 1
    }
    let tail = last
    let tailSteps = 0
    while (tail + 1 < graphemes.length && tailSteps < MAX_GLUE_TAIL && !GLUE_STOP.test((graphemes[tail + 1] as Grapheme).text)) {
      tail += 1
      tailSteps += 1
    }
    const from = Math.min(range.from, (graphemes[head] as Grapheme | undefined)?.start ?? range.from)
    const to = Math.max(range.to, (graphemes[tail] as Grapheme | undefined)?.end ?? range.to)
    const previous = spans[spans.length - 1]
    if (previous !== undefined && from < previous.to) previous.to = Math.max(previous.to, to)
    else spans.push({ from, to })
  }
  const chunks: TextChunk[] = []
  let from = 0
  for (const span of spans) {
    if (span.from > from) chunks.push({ glued: false, segments: sliceSegments(segments, from, span.from) })
    chunks.push({ glued: true, segments: sliceSegments(segments, span.from, span.to) })
    from = span.to
  }
  if (from < text.length) chunks.push({ glued: false, segments: sliceSegments(segments, from, text.length) })
  return chunks
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length
}

export function hasTranslations(blocks: readonly StoryBlock[]): boolean {
  return blocks.some((block) => 'translation' in block && block.translation !== undefined)
}
