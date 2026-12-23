import type { ReadingPosition } from './reading-position'
import type { StoryBlock } from './story-blocks'

export const READ_THRESHOLD = 0.9

export const READ_DWELL_MS = 5000

export interface AnchorBlock {
  id: string
  position: number
  length: number
}

export interface ResumeAnchor {
  index: number
  charOffset: number
}

export function anchorBlocksOf(blocks: readonly StoryBlock[], positions: readonly number[] | null): AnchorBlock[] {
  return blocks.map((block, index) => ({
    id: block.id,
    position: positions?.[index] ?? index + 1,
    length: 'text' in block ? block.text.length : 0,
  }))
}

const weightOf = (block: AnchorBlock) => Math.max(block.length, 1)

const clampIndex = (blocks: readonly AnchorBlock[], index: number) => Math.min(Math.max(index, 0), Math.max(blocks.length - 1, 0))

const clampOffset = (block: AnchorBlock | undefined, offset: number) => Math.min(Math.max(Math.floor(offset), 0), block?.length ?? 0)

export function chapterRatio(blocks: readonly AnchorBlock[], index: number, charOffset: number): number {
  if (blocks.length === 0) return 0
  const safeIndex = clampIndex(blocks, index)
  const total = blocks.reduce((sum, block) => sum + weightOf(block), 0)
  const before = blocks.slice(0, safeIndex).reduce((sum, block) => sum + weightOf(block), 0)
  const current = blocks[safeIndex] as AnchorBlock
  const within = current.length === 0 ? (safeIndex === blocks.length - 1 ? 1 : 0) : clampOffset(current, charOffset)
  return Math.min(1, (before + within) / total)
}

export function isChapterFinished(blocks: readonly AnchorBlock[], index: number, charOffset: number): boolean {
  if (blocks.length === 0) return false
  return index >= blocks.length - 1 || chapterRatio(blocks, index, charOffset) >= READ_THRESHOLD
}

export function advancePosition(
  previous: ReadingPosition,
  chapterId: string,
  blocks: readonly AnchorBlock[],
  index: number,
  charOffset: number,
  readAt: string,
  reachedEnd = false,
): ReadingPosition {
  const safeIndex = clampIndex(blocks, index)
  const block = blocks[safeIndex]
  const offset = clampOffset(block, charOffset)
  const finished = reachedEnd || isChapterFinished(blocks, safeIndex, offset)
  const readChapterIds = finished && !previous.readChapterIds.includes(chapterId) ? [...previous.readChapterIds, chapterId] : previous.readChapterIds
  return {
    chapterId,
    paragraphId: block?.id ?? null,
    charOffset: offset,
    paragraphPosition: block?.position ?? null,
    ratio: chapterRatio(blocks, safeIndex, offset),
    readChapterIds,
    readAt,
  }
}

function anchorAtRatio(blocks: readonly AnchorBlock[], ratio: number): ResumeAnchor {
  const total = blocks.reduce((sum, block) => sum + weightOf(block), 0)
  let remaining = Math.min(Math.max(ratio, 0), 1) * total
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index] as AnchorBlock
    if (remaining < weightOf(block) || index === blocks.length - 1) return { index, charOffset: clampOffset(block, remaining) }
    remaining -= weightOf(block)
  }
  return { index: 0, charOffset: 0 }
}

export function resumeAnchor(position: ReadingPosition, blocks: readonly AnchorBlock[]): ResumeAnchor {
  if (blocks.length === 0) return { index: 0, charOffset: 0 }
  const saved = position.paragraphId === null ? -1 : blocks.findIndex((block) => block.id === position.paragraphId)
  if (saved >= 0) return { index: saved, charOffset: clampOffset(blocks[saved], position.charOffset) }
  if (position.paragraphPosition !== null) {
    const savedPosition = position.paragraphPosition
    const earlier = blocks.reduce((found, block, index) => (block.position <= savedPosition ? index : found), -1)
    return { index: Math.max(earlier, 0), charOffset: 0 }
  }
  return anchorAtRatio(blocks, position.ratio)
}

export function hasReadEnough({ scrolled, dwellMs }: { scrolled: boolean; dwellMs: number }): boolean {
  return scrolled || dwellMs >= READ_DWELL_MS
}
