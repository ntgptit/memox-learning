import type { EbookBlock } from '../schema/index.ts'

/** A run of consecutive blocks of the main column that the book draws as one frame. */
export interface DerivedFrame {
  /** Where the run starts in the list handed to `deriveFrames`. */
  readonly start: number
  /** How many blocks it holds; a run of fewer than two is no frame. */
  readonly length: number
}

/** What only the book knows about the rows of a page with an aside column. */
export interface AsidePairingOptions {
  /** The runs of the main column the book frames. A run that is too short, out of range, inside another or holding a block of the aside is ignored. */
  readonly deriveFrames?: (blocks: readonly EbookBlock[]) => readonly DerivedFrame[]
  /** Whether a heading with no aside of its own may carry the title of the note that follows it in the aside. */
  readonly headingTakesAsideCap?: (block: EbookBlock) => boolean
}

export interface PairedRow {
  key: string
  mains: EbookBlock[]
  aside: EbookBlock[]
  derivedFrame?: boolean
  headerCapTitle?: string
}

export interface ResolvedAsideRow {
  row: PairedRow
  rowContinues: boolean
  asideStates: Array<{ block: EbookBlock; isContinuation: boolean }>
}

export function isContinuationPassageBlock(block: EbookBlock): boolean {
  if (block.region === 'right-col') return false
  if (block.kind === 'reading-passage' || block.kind === 'dialogue' || block.kind === 'example-box') return true
  return block.kind === 'section-heading' && (block.payload.level ?? 2) >= 2
}

export function blockHasPrompt(block: EbookBlock | undefined): boolean {
  if (block === undefined) return false
  if (
    block.kind === 'exercise-choice' ||
    block.kind === 'exercise-fill' ||
    block.kind === 'exercise-match' ||
    block.kind === 'exercise-order' ||
    block.kind === 'exercise-write' ||
    block.kind === 'exercise-table' ||
    block.kind === 'exercise-set'
  ) {
    return typeof block.payload.prompt === 'string' && block.payload.prompt.trim().length > 0
  }
  return false
}

export function asideNoteInfo(block: EbookBlock): { isInfoNote: boolean; title?: string; explicitContinuation: boolean } {
  if (block.kind !== 'page-note') return { isInfoNote: false, explicitContinuation: false }
  if (block.payload.tone !== 'info') return { isInfoNote: false, explicitContinuation: false }
  const trimmed = block.payload.title?.trim()
  return {
    isInfoNote: true,
    title: trimmed && trimmed.length > 0 ? trimmed : undefined,
    explicitContinuation: block.payload.continuation === true,
  }
}

function frameLengths(blocks: readonly EbookBlock[], frames: readonly DerivedFrame[]): Map<number, number> {
  const lengths = new Map<number, number>()
  for (const { start, length } of frames) {
    if (!Number.isInteger(start) || !Number.isInteger(length)) continue
    if (length < 2 || start < 0 || start + length > blocks.length) continue
    if (blocks.slice(start, start + length).some((block) => block.region === 'right-col')) continue
    if (!lengths.has(start)) lengths.set(start, length)
  }
  return lengths
}

export function pairAsideRows(blocks: readonly EbookBlock[], options: AsidePairingOptions): PairedRow[] {
  const frames = frameLengths(blocks, options.deriveFrames?.(blocks) ?? [])
  const rows: PairedRow[] = []
  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx]!
    const last = rows.at(-1)
    if (block.region === 'right-col' && last !== undefined && last.mains[0]?.region !== 'right-col') {
      last.aside.push(block)
      continue
    }
    const frameLength = frames.get(idx)
    if (frameLength !== undefined) {
      rows.push({ key: block.blockId, mains: blocks.slice(idx, idx + frameLength), aside: [], derivedFrame: true })
      idx += frameLength - 1
      continue
    }
    rows.push({ key: block.blockId, mains: [block], aside: [] })
  }

  const takesCap = options.headingTakesAsideCap
  if (takesCap === undefined) return rows

  const aligned: PairedRow[] = []
  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx]!
    const next = rows[idx + 1]
    const prevHadAside =
      aligned.at(-1) !== undefined && (aligned.at(-1)!.aside.length > 0 || aligned.at(-1)!.headerCapTitle !== undefined)
    if (
      !prevHadAside &&
      row.aside.length === 0 &&
      row.mains.length === 1 &&
      takesCap(row.mains[0]!) &&
      next !== undefined &&
      next.aside.length > 0
    ) {
      const firstInfo = asideNoteInfo(next.aside[0]!)
      if (firstInfo.isInfoNote && firstInfo.title !== undefined && !firstInfo.explicitContinuation) {
        aligned.push({ ...row, headerCapTitle: firstInfo.title })
        continue
      }
    }
    aligned.push(row)
  }
  return aligned
}

/** Which aside continues the one before it: the same title again, or a note that says so itself. */
export function resolveAsideRows(rows: readonly PairedRow[]): ResolvedAsideRow[] {
  let inRun = false
  let activeAsideTitle: string | undefined

  return rows.map((row) => {
    if (row.headerCapTitle !== undefined) {
      inRun = true
      activeAsideTitle = row.headerCapTitle
      return { row, rowContinues: false, asideStates: [] }
    }
    if (row.aside.length === 0) {
      inRun = false
      activeAsideTitle = undefined
      return { row, rowContinues: false, asideStates: [] }
    }
    const rowContinues = inRun
    inRun = true
    const asideStates = row.aside.map((block) => {
      const info = asideNoteInfo(block)
      const isContinuation =
        info.isInfoNote &&
        (info.explicitContinuation || (info.title !== undefined && activeAsideTitle === info.title))
      if (info.isInfoNote) {
        if (info.title !== undefined) activeAsideTitle = info.title
        else if (!info.explicitContinuation) activeAsideTitle = undefined
      } else {
        activeAsideTitle = undefined
      }
      return { block, isContinuation }
    })
    return { row, rowContinues, asideStates }
  })
}

export function nextRowHasExplicitContinuationAside(resolved: readonly ResolvedAsideRow[], fromIdx: number): boolean {
  for (let cursor = fromIdx + 1; cursor < resolved.length; cursor += 1) {
    const entry = resolved[cursor]!
    if (entry.asideStates.length > 0) {
      const first = entry.asideStates[0]!
      return asideNoteInfo(first.block).explicitContinuation
    }
    if (entry.row.headerCapTitle !== undefined || entry.row.derivedFrame) return false
    if (!entry.row.mains.every(isContinuationPassageBlock)) return false
  }
  return false
}
