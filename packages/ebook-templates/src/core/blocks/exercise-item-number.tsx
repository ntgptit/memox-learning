import { useMemo } from 'react'

import type { EbookCoreKit } from '../kit/contract.ts'
import { exerciseBlockGroups, exerciseBlockItems, type EbookExerciseBlock } from '../schema/index.ts'
import { circledNumber, computeItemNumbers } from './exercise-groups.tsx'

type SingleExerciseBlock = Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>

const isNumber = (value: number | string | null) => value !== null

function numberedItemCount(block: SingleExerciseBlock): number {
  switch (block.kind) {
    case 'exercise-table':
      return 0
    case 'exercise-match':
      return block.payload.leftItems.length
    case 'exercise-order':
    case 'exercise-write':
      return block.payload.items.length
    case 'exercise-fill':
      return computeItemNumbers(exerciseBlockItems(block.payload), exerciseBlockGroups(block.payload)).filter(isNumber).length
    case 'exercise-choice':
      return computeItemNumbers(exerciseBlockItems(block.payload), exerciseBlockGroups(block.payload)).filter(isNumber).length
  }
}

function hasPrintedLabel(block: SingleExerciseBlock): boolean {
  return block.kind !== 'exercise-table' && block.kind !== 'exercise-match' && exerciseBlockItems(block.payload).some((item) => 'sourceLabel' in item && item.sourceLabel !== undefined)
}

/** The kit with the item numbers this exercise prints: circled inside a set, none where the book prints a running text and on the only question of a numbered exercise unless the book prints a label there. */
export function useItemNumberKit(baseKit: EbookCoreKit, block: SingleExerciseBlock, embed: { numbered: boolean } | undefined): EbookCoreKit {
  const embedNumbered = embed?.numbered
  const hidesNumber = embedNumbered === false || (block.kind === 'exercise-fill' && block.payload.itemNumbers === 'none') || (embedNumbered === undefined && block.exerciseNumber !== undefined && numberedItemCount(block) === 1 && !hasPrintedLabel(block))
  return useMemo(() => {
    if (hidesNumber) return { ...baseKit, ItemNumber: () => null }
    if (embedNumbered === undefined) return baseKit
    const BaseItemNumber = baseKit.ItemNumber
    const ItemNumber = ({ value }: { value: number | string }) => <BaseItemNumber value={typeof value === 'number' ? circledNumber(value) : value} />
    return { ...baseKit, ItemNumber }
  }, [baseKit, embedNumbered, hidesNumber])
}
