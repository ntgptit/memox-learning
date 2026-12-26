import {
  exerciseBlockItemPaths,
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseSetPartBlocks,
  formatEbookPath,
  isExerciseFillAllGivenItem,
  type EbookBlock,
} from './blocks.ts'
import type { EbookChapterDocument } from './document.ts'
import { translationKey } from './ids.ts'

const CIRCLED_NUMBERS = '①-⑳㉑-㉟㊱-㊿❶-➓'

const LEADING_ITEM_INDEX_REGEX = new RegExp(
  [
    `^\\s*[(（]\\s*\\d{1,3}\\s*[)）]`,
    `^\\s*\\[\\s*\\d{1,3}\\s*\\]`,
    `^\\s*[${CIRCLED_NUMBERS}](?=[\\s.．)）]|$)`,
    `^\\s*\\d{1,3}\\s*[)）]`,
    `^\\s*\\d{1,3}\\s*[.．](?=\\s|$)`,
  ].join('|'),
  'u',
)

export const AUTO_NUMBERED_BLOCK_KINDS = [
  'exercise-fill',
  'exercise-choice',
  'exercise-match',
  'exercise-order',
  'exercise-write',
  'speaking-drill',
  'labeled-diagram',
  'exercise-set',
] as const

export type AutoNumberedBlockKind = (typeof AUTO_NUMBERED_BLOCK_KINDS)[number]

export interface DuplicateItemIndexIssue {
  source: 'document' | 'translation'
  blockId: string
  blockKind: AutoNumberedBlockKind
  itemId: string
  path: string
  text: string
  prefix: string
}

export function leadingItemIndexPrefix(text: string): string | null {
  const match = LEADING_ITEM_INDEX_REGEX.exec(text.normalize('NFC'))
  return match === null ? null : match[0].trim()
}

interface NumberedItemText {
  itemId: string
  path: string
  texts: Array<{ path: string; text: string | undefined }>
  translationKeys?: string[]
}

function numberedGroupsOf(block: EbookBlock, basePath: string): NumberedItemText[] {
  if (block.kind !== 'exercise-fill' && block.kind !== 'exercise-choice') return []
  return (block.payload.groups ?? []).map((group, idx) => {
    const groupPath = `${basePath}.payload.groups[${String(idx)}]`
    return {
      itemId: group.groupId,
      path: groupPath,
      texts: [{ path: `${groupPath}.prompt`, text: group.prompt }],
      translationKeys: [translationKey.groupPrompt(block.blockId, group.groupId)],
    }
  })
}

function numberedItemsOf(block: EbookBlock, basePath: string): NumberedItemText[] | null {
  switch (block.kind) {
    case 'exercise-fill': {
      if (block.payload.layout === 'dialogue' || block.payload.itemNumbers === 'none') return []
      const rows: NumberedItemText[] = []
      const itemPaths = exerciseBlockItemPaths(block.payload)
      exerciseBlockItems(block.payload).forEach((item, idx) => {
        if (item.isContext === true || isExerciseFillAllGivenItem(item)) return
        const segs = exerciseFillItemSegments(item)
        if (segs.some((seg) => seg.kind !== 'text' && seg.label !== undefined)) return
        const itemPath = `${basePath}.${formatEbookPath(itemPaths[idx] ?? [])}`
        const first = item.lines !== undefined ? item.lines[0]?.segments[0] : item.segments?.[0]
        const firstPath = item.lines !== undefined ? `${itemPath}.lines[0].segments[0].text` : `${itemPath}.segments[0].text`
        rows.push({
          itemId: item.itemId,
          path: itemPath,
          texts: [
            { path: `${itemPath}.prompt`, text: item.prompt },
            { path: `${itemPath}.promptBefore`, text: item.promptBefore },
            { path: firstPath, text: first?.kind === 'text' ? first.text : undefined },
          ],
        })
      })
      return rows
    }
    case 'exercise-choice': {
      const itemPaths = exerciseBlockItemPaths(block.payload)
      const rows: NumberedItemText[] = []
      exerciseBlockItems(block.payload).forEach((item, idx) => {
        if (item.given === true) return
        const itemPath = `${basePath}.${formatEbookPath(itemPaths[idx] ?? [])}`
        rows.push({ itemId: item.itemId, path: itemPath, texts: [{ path: `${itemPath}.prompt`, text: item.prompt }] })
      })
      return rows
    }
    case 'exercise-order':
    case 'exercise-write': {
      const itemPaths = exerciseBlockItemPaths(block.payload)
      return exerciseBlockItems(block.payload).map((item, idx) => {
        const itemPath = `${basePath}.${formatEbookPath(itemPaths[idx] ?? [])}`
        return { itemId: item.itemId, path: itemPath, texts: [{ path: `${itemPath}.prompt`, text: item.prompt }] }
      })
    }
    case 'exercise-match':
      return block.payload.leftItems.flatMap((item, idx) => {
        if (item.given === true) return []
        const itemPath = `${basePath}.payload.leftItems[${String(idx)}]`
        return [{ itemId: item.itemId, path: itemPath, texts: [{ path: `${itemPath}.label`, text: item.label }] }]
      })
    case 'speaking-drill':
      return (block.payload.cuePairs ?? []).map((pair, idx) => {
        const itemPath = `${basePath}.payload.cuePairs[${String(idx)}]`
        return { itemId: pair.itemId, path: itemPath, texts: [{ path: `${itemPath}.chips[0]`, text: pair.chips[0] }] }
      })
    case 'labeled-diagram':
      return block.payload.hotspots.map((spot, idx) => {
        const itemPath = `${basePath}.payload.hotspots[${String(idx)}]`
        return { itemId: spot.itemId, path: itemPath, texts: [{ path: `${itemPath}.label`, text: spot.label }] }
      })
    case 'exercise-set':
      return exerciseSetPartBlocks(block).flatMap((part, partIdx) => {
        const source = block.payload.parts[partIdx]
        const partPath = `${basePath}.payload.parts[${String(partIdx)}]`
        const promptRow: NumberedItemText[] =
          source === undefined
            ? []
            : [
                {
                  itemId: source.partId,
                  path: partPath,
                  texts: [{ path: `${partPath}.prompt`, text: source.prompt }],
                  translationKeys: [translationKey.partPrompt(block.blockId, source.partId)],
                },
              ]
        return [...promptRow, ...(numberedItemsOf(part, partPath) ?? [])]
      })
    default:
      return null
  }
}

export function findDuplicateItemIndexIssues(
  doc: EbookChapterDocument,
  translations?: Readonly<Record<string, string>>,
): DuplicateItemIndexIssue[] {
  const issues: DuplicateItemIndexIssue[] = []
  doc.pages.forEach((page, pageIdx) => {
    page.blocks.forEach((block, blockIdx) => {
      const blockPath = `pages[${String(pageIdx)}].blocks[${String(blockIdx)}]`
      const itemRows = numberedItemsOf(block, blockPath)
      if (itemRows === null) return
      const rows = [...numberedGroupsOf(block, blockPath), ...itemRows]
      const blockKind = block.kind as AutoNumberedBlockKind
      for (const row of rows) {
        for (const entry of row.texts) {
          if (entry.text === undefined) continue
          const prefix = leadingItemIndexPrefix(entry.text)
          if (prefix === null) continue
          issues.push({ source: 'document', blockId: block.blockId, blockKind, itemId: row.itemId, path: entry.path, text: entry.text, prefix })
        }
        if (translations === undefined) continue
        for (const key of row.translationKeys ?? [translationKey.itemPrompt(block.blockId, row.itemId), translationKey.item(row.itemId)]) {
          const text = translations[key]
          if (typeof text !== 'string') continue
          const prefix = leadingItemIndexPrefix(text)
          if (prefix === null) continue
          issues.push({ source: 'translation', blockId: block.blockId, blockKind, itemId: row.itemId, path: `translations["${key}"]`, text, prefix })
        }
      }
    })
  })
  return issues
}
