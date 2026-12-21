import { cueTableCellText, type EbookBlock, type EbookChapterDocument } from '@memox/ebook-templates/schema'

export interface DocumentBlockSlot {
  pageId: string
  pageOrder: number
  blockId: string
  blockPosition: number
  textLength: number
}

export interface SavedReadingAnchor {
  pageId: string | null
  blockId: string | null
  charOffset: number
  blockPosition: number | null
}

export interface ResolvedReadingAnchor {
  pageId: string
  blockId: string
  charOffset: number
  blockPosition: number
  fellBack: boolean
}

function textLengthOf(value: string | null | undefined): number {
  return value ? value.length : 0
}

function blockTextLength(block: EbookBlock): number {
  switch (block.kind) {
    case 'section-heading':
      return textLengthOf(block.payload.title) + textLengthOf(block.payload.subtitle)
    case 'page-note':
      return textLengthOf(block.payload.title) + textLengthOf(block.payload.body)
    case 'vocab-grid':
    case 'vocab-strip':
    case 'glossary-box':
      return block.payload.entries.reduce((sum, entry) => sum + entry.term.length, 0)
    case 'dialogue':
      return block.payload.lines.reduce((sum, line) => sum + line.text.length, 0)
    case 'reading-passage':
      return block.payload.paragraphs.reduce((sum, para) => sum + para.text.length, 0)
    case 'grammar-box':
      return (
        textLengthOf(block.payload.title) +
        textLengthOf(block.payload.pattern) +
        textLengthOf(block.payload.explanation) +
        block.payload.examples.reduce((sum, ex) => sum + ex.text.length, 0)
      )
    case 'example-box':
      return block.payload.lines.reduce((sum, line) => sum + line.text.length, 0)
    case 'cue-table':
      return block.payload.rows.reduce((sum, row) => sum + row.cells.reduce((s, cell) => s + cueTableCellText(cell).length, 0), 0)
    case 'hangeul-stroke-table':
      return block.payload.rows.reduce((sum, row) => sum + row.glyph.length + textLengthOf(row.name), 0)
    case 'speaking-drill':
      return block.payload.modelLines.reduce((sum, line) => sum + line.text.length, 0)
    case 'custom':
      return textLengthOf(block.payload.fallbackText)
    case 'illustration':
      return textLengthOf(block.payload.alt) + textLengthOf(block.payload.caption)
    case 'exercise-fill':
    case 'exercise-choice':
    case 'exercise-match':
    case 'exercise-order':
    case 'exercise-write':
    case 'exercise-table':
    case 'exercise-set':
      return textLengthOf(block.payload.prompt)
    case 'artifact-card':
      return textLengthOf(block.payload.title)
    case 'chart':
      return textLengthOf(block.payload.title) + textLengthOf(block.payload.sourceNote)
    case 'illustration-gallery':
    case 'labeled-diagram':
    case 'divider':
      return 0
  }
}

export function collectDocumentBlocks(document: EbookChapterDocument): DocumentBlockSlot[] {
  const slots: DocumentBlockSlot[] = []
  let position = 0
  for (const page of document.pages) {
    for (const block of page.blocks) {
      slots.push({
        pageId: page.pageId,
        pageOrder: page.pageOrder,
        blockId: block.blockId,
        blockPosition: position,
        textLength: blockTextLength(block),
      })
      position += 1
    }
  }
  return slots
}

function clampOffset(offset: number, maxLength: number): number {
  if (!Number.isFinite(offset) || offset <= 0) return 0
  const normalized = Math.trunc(offset)
  return Math.min(normalized, Math.max(0, maxLength))
}

export function resolveReadingAnchor(
  document: EbookChapterDocument,
  saved: SavedReadingAnchor | null,
): ResolvedReadingAnchor | null {
  const blocks = collectDocumentBlocks(document)
  const first = blocks[0]
  if (first === undefined) return null

  if (saved === null) {
    return {
      pageId: first.pageId,
      blockId: first.blockId,
      charOffset: 0,
      blockPosition: first.blockPosition,
      fellBack: false,
    }
  }

  if (saved.blockId !== null) {
    const exact = blocks.find((slot) => slot.blockId === saved.blockId)
    if (exact !== undefined) {
      return {
        pageId: exact.pageId,
        blockId: exact.blockId,
        charOffset: clampOffset(saved.charOffset, exact.textLength),
        blockPosition: exact.blockPosition,
        fellBack: false,
      }
    }
  }

  if (saved.blockPosition !== null && Number.isFinite(saved.blockPosition)) {
    const targetIndex = Math.min(Math.max(0, Math.trunc(saved.blockPosition) - 1), blocks.length - 1)
    const preceding = blocks[targetIndex] ?? first
    return {
      pageId: preceding.pageId,
      blockId: preceding.blockId,
      charOffset: 0,
      blockPosition: preceding.blockPosition,
      fellBack: true,
    }
  }

  if (saved.pageId !== null) {
    const pageFirst = blocks.find((slot) => slot.pageId === saved.pageId)
    if (pageFirst !== undefined) {
      return {
        pageId: pageFirst.pageId,
        blockId: pageFirst.blockId,
        charOffset: 0,
        blockPosition: pageFirst.blockPosition,
        fellBack: true,
      }
    }
  }

  return {
    pageId: first.pageId,
    blockId: first.blockId,
    charOffset: 0,
    blockPosition: first.blockPosition,
    fellBack: true,
  }
}

export function computeAnchorCompletionPct(blockPosition: number, totalBlocks: number): number {
  if (totalBlocks <= 0) return 0
  const clampedPosition = Math.max(0, Math.min(blockPosition, totalBlocks - 1))
  return Math.min(100, Math.max(0, Math.round(((clampedPosition + 1) / totalBlocks) * 100)))
}
