import { z } from 'zod'

import { exerciseBlockItems, exerciseFillItemSegments, exerciseSetPartBlocks, type EbookBlock } from './blocks.ts'
import type { EbookPageModel } from './document.ts'
import { scopedIdSchema, templateKeySchema } from './ids.ts'

export const sheetLayoutElementSchema = z.object({
  blockId: scopedIdSchema,
  itemId: scopedIdSchema.optional(),
  xPt: z.number().finite().min(0),
  yPt: z.number().finite().min(0),
  widthPt: z.number().finite().positive(),
  heightPt: z.number().finite().positive(),
  zIndex: z.number().int().min(0).default(0),
  fontSpec: z.string().trim().min(1).optional(),
  lineBreakHint: z.string().optional(),
  imageScale: z.number().finite().positive().optional(),
})

export const ebookSheetProfileSchema = z.object({
  templateKey: templateKeySchema,
  revisionId: z.string().trim().min(1),
  pageId: scopedIdSchema,
  rendererVersion: z.number().int().min(1),
  unit: z.literal('pt'),
  widthPt: z.number().finite().positive(),
  heightPt: z.number().finite().positive(),
  revisionHash: z.string().trim().min(1),
  elements: z.array(sheetLayoutElementSchema).min(1),
})

export type EbookSheetProfile = z.infer<typeof ebookSheetProfileSchema>

export type SheetProfileCompatibility =
  | { compatible: true }
  | { compatible: false; reason: 'missing_profile' | 'revision_mismatch' | 'page_mismatch' | 'unknown_block' | 'unknown_item'; detail?: string }

function addBlockItemIds(block: EbookBlock, items: Set<string>): void {
  if (block.kind === 'exercise-set') {
    for (const part of exerciseSetPartBlocks(block)) addBlockItemIds(part, items)
  } else if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      items.add(item.itemId)
      for (const seg of exerciseFillItemSegments(item)) {
        if (seg.kind === 'blank') items.add(seg.blankId)
        if (seg.kind === 'choice') items.add(seg.choiceId)
      }
    }
  } else if (block.kind === 'exercise-choice' || block.kind === 'exercise-order' || block.kind === 'exercise-write') {
    for (const item of exerciseBlockItems(block.payload)) items.add(item.itemId)
  } else if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) items.add(item.itemId)
  } else if (block.kind === 'exercise-table') {
    for (const row of block.payload.rows) {
      for (const cell of row.cells) {
        if (cell.kind === 'input') items.add(cell.itemId)
      }
    }
  } else if (block.kind === 'speaking-drill') {
    for (const pair of block.payload.cuePairs ?? []) items.add(pair.itemId)
  } else if (block.kind === 'illustration-gallery') {
    for (const item of block.payload.items) items.add(item.itemId)
  } else if (block.kind === 'labeled-diagram') {
    for (const spot of block.payload.hotspots) items.add(spot.itemId)
  }
}

function itemIdsOfPage(page: EbookPageModel): Map<string, ReadonlySet<string>> {
  const byBlock = new Map<string, ReadonlySet<string>>()
  for (const block of page.blocks) {
    const items = new Set<string>()
    addBlockItemIds(block, items)
    byBlock.set(block.blockId, items)
  }
  return byBlock
}

export function validateSheetProfileAgainstPage(
  profile: EbookSheetProfile | null | undefined,
  page: EbookPageModel,
  expectedRevisionId: string,
): SheetProfileCompatibility {
  if (!profile) return { compatible: false, reason: 'missing_profile' }
  if (profile.revisionId !== expectedRevisionId) {
    return { compatible: false, reason: 'revision_mismatch', detail: `${profile.revisionId} !== ${expectedRevisionId}` }
  }
  if (profile.pageId !== page.pageId) {
    return { compatible: false, reason: 'page_mismatch', detail: `${profile.pageId} !== ${page.pageId}` }
  }
  const blockItems = itemIdsOfPage(page)
  for (const el of profile.elements) {
    const items = blockItems.get(el.blockId)
    if (!items) {
      return { compatible: false, reason: 'unknown_block', detail: el.blockId }
    }
    if (el.itemId !== undefined && !items.has(el.itemId)) {
      return { compatible: false, reason: 'unknown_item', detail: `${el.blockId}:${el.itemId}` }
    }
  }
  return { compatible: true }
}
