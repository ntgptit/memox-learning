import {
  exerciseBlockItems,
  exerciseSetPartBlocks,
  isExerciseBlock,
  isExerciseFillContextItem,
  type EbookBlock,
} from './blocks.ts'
import type { EbookChapterDocument } from './document.ts'

export interface PracticeExerciseItem {
  readonly blockId: string
  readonly itemId: string
  readonly exerciseVersion: number
}

export function checkableBlockItemIds(block: EbookBlock): string[] {
  switch (block.kind) {
    case 'exercise-choice':
      return exerciseBlockItems(block.payload)
        .filter((item) => item.ungraded !== true)
        .map((item) => item.itemId)
    case 'exercise-fill':
      return exerciseBlockItems(block.payload).flatMap((item) => {
        if (isExerciseFillContextItem(item)) return []
        if (item.segments !== undefined) {
          return item.segments.flatMap((seg) => {
            if (seg.kind === 'blank') {
              return seg.open === true && seg.sampleAnswer === undefined ? [] : [seg.blankId]
            }
            if (seg.kind === 'choice') return [seg.choiceId]
            return []
          })
        }
        return [item.itemId]
      })
    case 'exercise-match':
      return block.payload.leftItems.map((item) => item.itemId)
    case 'exercise-order':
      return block.payload.items.map((item) => item.itemId)
    case 'exercise-write':
      return block.payload.items.filter((item) => item.sampleAnswer !== undefined).map((item) => item.itemId)
    case 'exercise-table':
      return block.payload.rows.flatMap((row) =>
        row.cells.flatMap((cell) =>
          cell.kind === 'input' && (cell.acceptedAnswers?.length ?? 0) > 0 ? [cell.itemId] : [],
        ),
      )
    case 'exercise-set':
      return exerciseSetPartBlocks(block).flatMap(checkableBlockItemIds)
    default:
      return []
  }
}

export function collectPracticeExerciseItems(document: EbookChapterDocument): PracticeExerciseItem[] {
  const items: PracticeExerciseItem[] = []
  const seen = new Set<string>()
  for (const page of document.pages) {
    if (page.studyGuideMode === 'worked-example') continue
    for (const block of page.blocks) {
      if (!isExerciseBlock(block)) continue
      for (const itemId of checkableBlockItemIds(block)) {
        const key = `${block.blockId}:${itemId}`
        if (seen.has(key)) continue
        seen.add(key)
        items.push({
          blockId: block.blockId,
          itemId,
          exerciseVersion: block.exerciseVersion,
        })
      }
    }
  }
  return items
}
