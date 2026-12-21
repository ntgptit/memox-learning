import type { AnchorBlock, ResumeAnchor } from '../domain/reading-anchor'

export const blockAnchorId = (blockId: string) => `story-block-${blockId}`

export const READING_TEXT_ATTRIBUTE = 'data-reading-text'

const LINE_GAP_PX = 8

type CaretDocument = Document & {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  caretRangeFromPoint?: (x: number, y: number) => Range | null
}

export function stickyInset(): number {
  let inset = 0
  for (const bar of document.querySelectorAll('[data-slot="sticky-bar"][data-side="top"]')) {
    const box = bar.getBoundingClientRect()
    if (box.height > 0 && box.top <= box.height) inset = Math.max(inset, box.bottom)
  }
  return inset
}

const blockElement = (block: AnchorBlock | undefined) => (block === undefined ? null : document.getElementById(blockAnchorId(block.id)))

const textElementOf = (element: HTMLElement) => element.querySelector<HTMLElement>(`[${READING_TEXT_ATTRIBUTE}]`) ?? element

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const caretDocument = document as CaretDocument
  if (typeof caretDocument.caretPositionFromPoint === 'function') {
    const position = caretDocument.caretPositionFromPoint(x, y)
    return position === null ? null : { node: position.offsetNode, offset: position.offset }
  }
  if (typeof caretDocument.caretRangeFromPoint === 'function') {
    const range = caretDocument.caretRangeFromPoint(x, y)
    return range === null ? null : { node: range.startContainer, offset: range.startOffset }
  }
  return null
}

function charOffsetAt(text: HTMLElement, y: number): number {
  const box = text.getBoundingClientRect()
  if (box.top >= y) return 0
  const caret = caretAt(box.left + 1, y)
  if (caret === null || !text.contains(caret.node)) return 0
  const range = document.createRange()
  range.setStart(text, 0)
  range.setEnd(caret.node, caret.offset)
  return range.toString().length
}

export function readAnchor(blocks: readonly AnchorBlock[]): ResumeAnchor | null {
  const line = stickyInset() + LINE_GAP_PX
  for (let index = 0; index < blocks.length; index += 1) {
    const element = blockElement(blocks[index])
    if (element === null) continue
    if (element.getBoundingClientRect().bottom <= line) continue
    const block = blocks[index] as AnchorBlock
    return { index, charOffset: block.length === 0 ? 0 : charOffsetAt(textElementOf(element), line) }
  }
  return null
}

export function lastBlockShown(blocks: readonly AnchorBlock[]): boolean {
  const element = blockElement(blocks[blocks.length - 1])
  return element !== null && element.getBoundingClientRect().bottom <= window.innerHeight
}

function textPointTop(text: HTMLElement, charOffset: number): number | null {
  if (charOffset <= 0) return null
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT)
  let remaining = charOffset
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0
    if (remaining < length) {
      const range = document.createRange()
      range.setStart(node, remaining)
      range.setEnd(node, remaining + 1)
      const rects = typeof range.getClientRects === 'function' ? range.getClientRects() : null
      const rect = rects === null || rects.length === 0 ? null : rects[0]
      return rect === null || rect === undefined ? null : rect.top
    }
    remaining -= length
  }
  return null
}

export function scrollToAnchor(blocks: readonly AnchorBlock[], anchor: ResumeAnchor): boolean {
  const element = blockElement(blocks[anchor.index])
  if (element === null) return false
  const top = textPointTop(textElementOf(element), anchor.charOffset) ?? element.getBoundingClientRect().top
  window.scrollTo({ top: Math.max(window.scrollY + top - stickyInset() - LINE_GAP_PX, 0), behavior: 'instant' })
  return true
}
