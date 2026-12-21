import { diffArrays } from 'diff'

import { DEFAULT_LIMITS, type StoryLimits } from './story-editing'
import { changeKind, newBlock, withMarkup, type EditorBlock, type TextEditorBlock, type TextKind } from './story-editor-blocks'
import { parseMarkup } from './story-markup'

export type ChapterEditMode = 'text' | 'blocks'

export type ImageEditorBlock = Extract<EditorBlock, { kind: 'image' }>

export type ChapterImages = Readonly<Record<number, ImageEditorBlock>>

export interface ChapterText {
  text: string
  images: ChapterImages
}

export type ChapterTextError =
  | { code: 'image_unknown' | 'image_repeated' | 'empty_text'; line: number }
  | { code: 'text_too_long'; line: number; max: number }
  | { code: 'too_many_images'; line: null; max: number }

export interface ChapterTextSummary {
  kept: number
  edited: number
  added: number
  removed: number
}

export type ChapterTextResult = { ok: true; blocks: EditorBlock[]; summary: ChapterTextSummary; dropsData: boolean; changed: boolean } | { ok: false; errors: ChapterTextError[] }

type ParsedBlock = { kind: TextKind; markup: string; line: number } | { kind: 'divider'; line: number } | { kind: 'image'; block: ImageEditorBlock; line: number }

const HEADING = /^#(?:\s|$)/
const QUOTE = /^>(?:\s|$)/
const IMAGE_LINE = /^\[\[[^\]\d]*(\d+)\s*\]\]$/
const DIVIDER = '---'
const ESCAPE = '\\'

function isTextKind(kind: EditorBlock['kind']): kind is TextKind {
  return kind === 'text' || kind === 'heading' || kind === 'quote'
}

function needsEscape(markup: string): boolean {
  return HEADING.test(markup) || QUOTE.test(markup) || markup.trim() === DIVIDER || markup.startsWith(ESCAPE) || markup.startsWith('[[')
}

function textOf(block: TextEditorBlock): string {
  if (block.kind === 'heading') return `# ${block.markup}`
  if (block.kind === 'quote') return `> ${block.markup}`
  return needsEscape(block.markup) ? `${ESCAPE}${block.markup}` : block.markup
}

export function chapterToText(blocks: readonly EditorBlock[], imageLabel: string): ChapterText {
  const images: Record<number, ImageEditorBlock> = {}
  const parts = blocks.map((block) => {
    if (block.kind === 'divider') return DIVIDER
    if (block.kind === 'image') {
      const number = Object.keys(images).length + 1
      images[number] = block
      return `[[${imageLabel} ${number}]]`
    }
    return textOf(block)
  })
  return { text: parts.join('\n\n'), images }
}

function splitBlocks(text: string): { source: string; line: number }[] {
  const chunks: { source: string; line: number }[] = []
  let current: string[] = []
  let start = 0
  const flush = () => {
    if (current.length > 0) chunks.push({ source: current.join('\n'), line: start })
    current = []
  }
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === '') {
      flush()
      return
    }
    if (current.length === 0) start = index + 1
    current.push(line)
  })
  flush()
  return chunks
}

function parseBlock(source: string, line: number, images: ChapterImages): ParsedBlock | ChapterTextError {
  const image = IMAGE_LINE.exec(source.trim())
  if (image !== null) {
    const block = images[Number(image[1])]
    return block === undefined ? { code: 'image_unknown', line } : { kind: 'image', block, line }
  }
  if (source.trim() === DIVIDER) return { kind: 'divider', line }
  if (HEADING.test(source)) return { kind: 'heading', markup: source.slice(2), line }
  if (QUOTE.test(source)) return { kind: 'quote', markup: source.slice(2), line }
  return { kind: 'text', markup: source.startsWith(ESCAPE) ? source.slice(1) : source, line }
}

function parseChapterText(text: string, images: ChapterImages, limits: StoryLimits): { blocks: ParsedBlock[]; errors: ChapterTextError[] } {
  const blocks: ParsedBlock[] = []
  const errors: ChapterTextError[] = []
  const usedImages = new Set<string>()
  for (const chunk of splitBlocks(text)) {
    const parsed = parseBlock(chunk.source, chunk.line, images)
    if ('code' in parsed) {
      errors.push(parsed)
      continue
    }
    if (parsed.kind === 'image') {
      if (usedImages.has(parsed.block.id)) errors.push({ code: 'image_repeated', line: parsed.line })
      usedImages.add(parsed.block.id)
    }
    if (isTextKind(parsed.kind) && 'markup' in parsed) {
      const plain = parseMarkup(parsed.markup).text
      if (plain.trim() === '') errors.push({ code: 'empty_text', line: parsed.line })
      else if (plain.length > limits.maxParagraphChars) errors.push({ code: 'text_too_long', line: parsed.line, max: limits.maxParagraphChars })
    }
    blocks.push(parsed)
  }
  if (usedImages.size > limits.maxImages) errors.push({ code: 'too_many_images', line: null, max: limits.maxImages })
  return { blocks, errors }
}

function keyOfBlock(block: EditorBlock): string {
  if (block.kind === 'divider') return DIVIDER
  if (block.kind === 'image') return `image\u0000${block.id}`
  return `${block.kind}\u0000${block.markup}`
}

function keyOfParsed(block: ParsedBlock): string {
  if (block.kind === 'divider') return DIVIDER
  if (block.kind === 'image') return `image\u0000${block.block.id}`
  return `${block.kind}\u0000${block.markup}`
}

type Match = { kind: 'kept'; previous: number } | { kind: 'edited'; previous: number }

interface Gap {
  before: number[]
  after: number[]
}

function alignByDiff(previousKeys: string[], parsedKeys: string[]): { anchors: [number, number][]; gaps: Gap[] } {
  const anchors: [number, number][] = []
  const gaps: Gap[] = []
  let gap: Gap = { before: [], after: [] }
  let before = 0
  let after = 0
  for (const change of diffArrays(previousKeys, parsedKeys)) {
    const count = change.value.length
    if (change.removed) {
      gap.before.push(...Array.from({ length: count }, (_, offset) => before + offset))
      before += count
      continue
    }
    if (change.added) {
      gap.after.push(...Array.from({ length: count }, (_, offset) => after + offset))
      after += count
      continue
    }
    gaps.push(gap)
    gap = { before: [], after: [] }
    for (let offset = 0; offset < count; offset += 1) anchors.push([before + offset, after + offset])
    before += count
    after += count
  }
  gaps.push(gap)
  return { anchors, gaps }
}

function matchBlocks(previous: readonly EditorBlock[], parsed: readonly ParsedBlock[]): Map<number, Match> {
  const previousKeys = previous.map(keyOfBlock)
  const parsedKeys = parsed.map(keyOfParsed)
  const { anchors, gaps } = alignByDiff(previousKeys, parsedKeys)
  const matches = new Map<number, Match>()
  const usedPrevious = new Set<number>()
  for (const [before, after] of anchors) {
    matches.set(after, { kind: 'kept', previous: before })
    usedPrevious.add(before)
  }
  parsedKeys.forEach((key, after) => {
    if (matches.has(after)) return
    const before = previousKeys.findIndex((candidate, index) => candidate === key && !usedPrevious.has(index))
    if (before === -1) return
    matches.set(after, { kind: 'kept', previous: before })
    usedPrevious.add(before)
  })
  for (const gap of gaps) {
    const before = gap.before.filter((index) => !usedPrevious.has(index))
    const after = gap.after.filter((index) => !matches.has(index))
    for (const group of ['text', 'divider'] as const) {
      const inGroup = (kind: EditorBlock['kind']) => (group === 'text' ? isTextKind(kind) : kind === 'divider')
      const olds = before.filter((index) => inGroup(previous[index]!.kind))
      const news = after.filter((index) => inGroup(parsed[index]!.kind))
      for (let k = 0; k < Math.min(olds.length, news.length); k += 1) {
        matches.set(news[k]!, { kind: group === 'text' ? 'edited' : 'kept', previous: olds[k]! })
        usedPrevious.add(olds[k]!)
      }
    }
  }
  return matches
}

function holdsData(block: EditorBlock): boolean {
  if (block.kind === 'divider') return false
  if (block.kind === 'image') return block.assetId !== null || block.caption.trim() !== ''
  return block.terms.length > 0 || Object.values(block.translations).some((value) => value.trim() !== '')
}

function buildBlock(parsed: ParsedBlock, match: Match | undefined, previous: readonly EditorBlock[], newId: () => string): EditorBlock {
  if (parsed.kind === 'image') return parsed.block
  const old = match === undefined ? undefined : previous[match.previous]
  if (old === undefined) {
    const created = newBlock(parsed.kind, newId())
    return parsed.kind === 'divider' ? created : { ...(created as TextEditorBlock), markup: parsed.markup }
  }
  if (match?.kind === 'kept' || parsed.kind === 'divider') return old
  return withMarkup(changeKind(old, parsed.kind) as TextEditorBlock, parsed.markup)
}

export function applyChapterText(previous: readonly EditorBlock[], text: string, images: ChapterImages, newId: () => string, limits: StoryLimits = DEFAULT_LIMITS): ChapterTextResult {
  const { blocks: parsed, errors } = parseChapterText(text, images, limits)
  if (errors.length > 0) return { ok: false, errors }
  const matches = matchBlocks(previous, parsed)
  const blocks = parsed.map((block, index) => buildBlock(block, matches.get(index), previous, newId))
  const kept = new Set(blocks.map((block) => block.id))
  const removed = previous.filter((block) => !kept.has(block.id))
  const edited = [...matches.values()].filter((match) => match.kind === 'edited').length
  const matched = parsed.filter((block, index) => block.kind === 'image' || matches.has(index)).length
  const summary = { kept: matched - edited, edited, added: blocks.length - matched, removed: removed.length }
  const changed = blocks.length !== previous.length || blocks.some((block, index) => block !== previous[index])
  return { ok: true, blocks, summary, dropsData: removed.some(holdsData), changed }
}
