import { stickyInset } from '@/shared/lib/sticky-inset'

import type { DocumentBlockSlot } from '../domain/reading-anchor'

const VIEWPORT_TOP_ANCHOR_PX = 160
const VIEWPORT_BOTTOM_TOLERANCE_PX = 4
const LINE_GAP_PX = 8

function isMeasuredRect(rect: DOMRect): boolean {
  return !(rect.height === 0 && rect.top === 0 && rect.bottom === 0)
}

function isAtDocumentBottom(viewportHeight: number): boolean {
  const root = window.document.documentElement
  if (root === null || viewportHeight <= 0) return false
  const scrollHeight = root.scrollHeight
  return scrollHeight > viewportHeight && window.scrollY + viewportHeight >= scrollHeight - VIEWPORT_BOTTOM_TOLERANCE_PX
}

function isLastBlockReached(lastSlot: DocumentBlockSlot): boolean {
  const lastElement = findBlockElement(lastSlot.blockId)
  if (lastElement === null) return false
  const lastRect = lastElement.getBoundingClientRect()
  if (!isMeasuredRect(lastRect)) return false
  const viewportHeight = window.innerHeight
  if (viewportHeight <= 0) return false
  return lastRect.bottom <= viewportHeight + VIEWPORT_BOTTOM_TOLERANCE_PX || isAtDocumentBottom(viewportHeight)
}

export function detectVisibleBlockSlot(blocks: readonly DocumentBlockSlot[]): DocumentBlockSlot | null {
  if (blocks.length === 0 || typeof window === 'undefined') return blocks[0] ?? null
  const lastSlot = blocks[blocks.length - 1]
  if (lastSlot !== undefined && isLastBlockReached(lastSlot)) return lastSlot
  let best: DocumentBlockSlot | null = null
  let sawMeasuredRect = false

  for (const slot of blocks) {
    const element = findBlockElement(slot.blockId)
    if (element === null) continue
    const rect = element.getBoundingClientRect()
    if (!isMeasuredRect(rect)) continue
    sawMeasuredRect = true
    if (rect.top <= VIEWPORT_TOP_ANCHOR_PX) {
      best = slot
    } else if (best === null && rect.bottom > 0) {
      best = slot
      break
    } else {
      break
    }
  }

  if (!sawMeasuredRect) return null
  return best ?? blocks[0] ?? null
}

export function findBlockElement(blockId: string): Element | null {
  return window.document.querySelector(`[data-block="${blockId}"]`)
}

export function scrollToBlock(element: Element): void {
  const top = window.scrollY + element.getBoundingClientRect().top - stickyInset() - LINE_GAP_PX
  window.scrollTo({ top: Math.max(top, 0), behavior: 'instant' })
}
