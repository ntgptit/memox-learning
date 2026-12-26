import { createContext, useContext } from 'react'

import { stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import type { EbookBlock, ExerciseFillSegment } from '../../../core/schema/index.ts'

export interface SejongFillContextValue {
  readonly surface?: string
  readonly appearance?: string
  readonly setAppearance?: string
  readonly inSet: boolean
  readonly hasWordBank: boolean
  readonly columns?: 2 | 3
  readonly inlineWordBank?: import('react').ReactNode
}

export const SejongFillContext = createContext<SejongFillContextValue>({
  inSet: false,
  hasWordBank: false,
})

export function useSejongFillContext(): SejongFillContextValue {
  return useContext(SejongFillContext)
}

export interface SejongChoiceItemContextValue {
  readonly isCutRow: boolean
  readonly isQuestionBox: boolean
  readonly isQuestionSide: boolean
  readonly isOxCards: boolean
  readonly isOxChips: boolean
  readonly isTextOptions: boolean
  readonly isOptionsRow: boolean
  readonly isMatchMany: boolean
  readonly isChooseBoxes: boolean
  readonly isAnswerBox: boolean
  readonly isMapOptions: boolean
  readonly isShortTextRow: boolean
  readonly hasMedia: boolean
  readonly optionAssetIds: ReadonlyMap<string, string>
}

export const SejongChoiceItemContext = createContext<SejongChoiceItemContextValue>({
  isCutRow: false,
  isQuestionBox: false,
  isQuestionSide: false,
  isOxCards: false,
  isOxChips: false,
  isTextOptions: false,
  isOptionsRow: false,
  isMatchMany: false,
  isChooseBoxes: false,
  isAnswerBox: false,
  isMapOptions: false,
  isShortTextRow: false,
  hasMedia: false,
  optionAssetIds: new Map(),
})

export function useSejongChoiceItemContext(): SejongChoiceItemContextValue {
  return useContext(SejongChoiceItemContext)
}

export function isCutAssetId(assetId: string | undefined): boolean {
  return Boolean(assetId && assetId.endsWith('-cut'))
}

export function isRoundAssetId(assetId: string | undefined): boolean {
  return Boolean(assetId && assetId.endsWith('-round'))
}

type FillPayload = Extract<EbookBlock, { kind: 'exercise-fill' }>['payload']
type FillItem = NonNullable<FillPayload['items']>[number]
type ChoiceBlock = Extract<EbookBlock, { kind: 'exercise-choice' }>
type ChoicePayload = ChoiceBlock['payload']
type ChoiceItem = NonNullable<ChoicePayload['items']>[number]

export interface FoundFillItemMeta {
  readonly item: FillItem
  readonly segments?: readonly ExerciseFillSegment[]
  readonly lines?: FillItem['lines']
  readonly flagCode?: string
  readonly assetId?: string
  readonly inSet: boolean
  readonly blockAppearance?: string
  readonly setAppearance?: string
  readonly hasWordBank: boolean
  readonly surface?: string
  readonly itemCount: number
}

export function findFillItemMeta(
  blocks: ReadonlyMap<string, EbookBlock>,
  itemId: string | undefined,
): FoundFillItemMeta | null {
  if (!itemId) return null
  for (const block of blocks.values()) {
    if (block.kind === 'exercise-fill') {
      const item = findInFillPayload(block.payload, itemId)
      if (item) {
        return {
          item,
          segments: item.segments,
          lines: item.lines,
          flagCode: item.flagCode,
          assetId: item.assetId,
          inSet: false,
          blockAppearance: block.appearance,
          hasWordBank: Boolean(block.payload.wordBank && block.payload.wordBank.length > 0),
          surface: block.payload.surface,
          itemCount: block.payload.items?.length ?? 0,
        }
      }
    } else if (block.kind === 'exercise-set') {
      for (const part of block.payload.parts) {
        if (part.kind !== 'exercise-fill') continue
        const item = findInFillPayload(part.payload, itemId)
        if (item) {
          return {
            item,
            segments: item.segments,
            lines: item.lines,
            flagCode: item.flagCode,
            assetId: item.assetId,
            inSet: true,
            setAppearance: block.appearance,
            hasWordBank: Boolean(part.payload.wordBank && part.payload.wordBank.length > 0),
            surface: part.payload.surface,
            itemCount: part.payload.items?.length ?? 0,
          }
        }
      }
    }
  }
  return null
}

function findInFillPayload(payload: FillPayload, itemId: string): FillItem | undefined {
  const direct = payload.items?.find((entry) => entry.itemId === itemId)
  if (direct) return direct
  if (payload.groups) {
    for (const group of payload.groups) {
      const found = group.items.find((entry) => entry.itemId === itemId)
      if (found) return found
    }
  }
  return undefined
}

export interface FoundChoiceItemMeta {
  readonly item: ChoiceItem
  readonly choiceBlock: ChoiceBlock
  readonly inSet: boolean
  readonly inReviewSheet: boolean
  readonly itemCount: number
  readonly blockAppearance?: string
  readonly setAppearance?: string
  readonly isCutRow: boolean
  readonly isQuestionBox: boolean
  readonly isQuestionSide: boolean
  readonly isOxCards: boolean
  readonly isOxChips: boolean
  readonly isTextOptions: boolean
  readonly isOptionsRow: boolean
  readonly isMatchMany: boolean
  readonly isChooseBoxes: boolean
  readonly isAnswerBox: boolean
  readonly isMapOptions: boolean
  readonly isShortTextRow: boolean
  readonly hasMedia: boolean
  readonly optionAssetIds: ReadonlyMap<string, string>
}

export function findChoiceItemMeta(
  blocks: ReadonlyMap<string, EbookBlock>,
  itemId: string | undefined,
): FoundChoiceItemMeta | null {
  if (!itemId) return null
  for (const block of blocks.values()) {
    if (block.kind === 'exercise-choice') {
      const item = findInChoicePayload(block.payload, itemId)
      if (item) return buildChoiceMeta(item, block, false, block.frame?.kind === 'sj-review-sheet', block.payload.items?.length ?? 0, block.appearance, undefined)
    } else if (block.kind === 'exercise-set') {
      for (const part of block.payload.parts) {
        if (part.kind !== 'exercise-choice') continue
        const item = findInChoicePayload(part.payload, itemId)
        if (item) {
          const partBlock: ChoiceBlock = {
            blockId: `${block.blockId}~${part.partId}`,
            kind: 'exercise-choice',
            exerciseVersion: block.exerciseVersion,
            payload: part.payload,
          }
          return buildChoiceMeta(item, partBlock, true, block.frame?.kind === 'sj-review-sheet', part.payload.items?.length ?? 0, undefined, block.appearance)
        }
      }
    }
  }
  return null
}

function findInChoicePayload(payload: ChoicePayload, itemId: string): ChoiceItem | undefined {
  const direct = payload.items?.find((entry) => entry.itemId === itemId)
  if (direct) return direct
  if (payload.groups) {
    for (const group of payload.groups) {
      const found = group.items.find((entry) => entry.itemId === itemId)
      if (found) return found
    }
  }
  return undefined
}

function buildChoiceMeta(
  item: ChoiceItem,
  choiceBlock: ChoiceBlock,
  inSet: boolean,
  inReviewSheet: boolean,
  itemCount: number,
  blockAppearance: string | undefined,
  setAppearance: string | undefined,
): FoundChoiceItemMeta {
  const optionAssetIds = new Map<string, string>()
  for (const opt of item.options) {
    if (opt.assetId) optionAssetIds.set(opt.optionId, opt.assetId)
  }
  const hasMedia = Boolean(item.assetId || item.flagCode)
  const hasVisualOptions = item.options.some((opt) => Boolean(opt.assetId || opt.assetIds || opt.flagCode || opt.chart))
  const allVisual = hasVisualOptions && item.options.every((opt) => Boolean(opt.assetId || opt.assetIds || opt.flagCode || opt.chart))
  const allCut = hasVisualOptions && item.options.every((opt) => isCutAssetId(opt.assetId))
  const isOxOptions =
    !hasVisualOptions &&
    item.options.length === 2 &&
    item.options.every((opt) => opt.label.trim() === '○' || opt.label.trim() === '×')
  const isMapOptions = blockAppearance === 'sj-map-options'
  const isMatchMany = blockAppearance === 'sj-match-many'
  const isQuestionSide = blockAppearance === 'sj-question-side'
  const isAnswerBox = blockAppearance === 'sj-answer-box' || (hasMedia && hasVisualOptions && !isMatchMany && !isQuestionSide && !inReviewSheet)
  const hasCircledOption = item.options.some((o) => /^[\u2460-\u2473]/.test(o.label.trim()))
  const isChooseBoxes = blockAppearance === 'sj-choose-boxes' || (inSet && item.multiple === true && !hasVisualOptions && !hasCircledOption)
  const isOxChips =
    blockAppearance === 'sj-ox-chips' ||
    (inSet && isOxOptions && !hasMedia && Boolean(item.prompt) && stripInlineEmphasis(item.prompt!).replace(/\s+/g, '').length <= 10)
  const isQuestionBox =
    blockAppearance === 'sj-question-box' ||
    (inSet && !isOxOptions && !isChooseBoxes && Boolean(item.prompt || (item.lines && item.lines.length > 0)))
  const isOptionsRow =
    blockAppearance === 'sj-options-row' ||
    (inSet && allVisual && !allCut && !isAnswerBox && (item.options.length === 3 || item.options.length === 4))
  const isOxCards = blockAppearance === 'sj-ox-cards' || (inSet && isOxOptions && hasMedia)
  const isShortTextRow =
    inSet &&
    !isOxOptions &&
    !hasVisualOptions &&
    !isChooseBoxes &&
    !isQuestionBox &&
    item.options.length === 4 &&
    item.options.every((o) => stripInlineEmphasis(o.label).replace(/^[\u2460-\u2473]\s*/, '').trim().length <= 4)
  const isTextOptions =
    blockAppearance === 'sj-text-options' ||
    (inSet && !isOxOptions && !hasVisualOptions && !isQuestionBox && !isChooseBoxes && !isShortTextRow)
  const isCutRow = isOptionsRow || isMatchMany || isAnswerBox || (!isQuestionSide && (allCut || (hasVisualOptions && isQuestionBox)))
  return {
    item,
    choiceBlock,
    inSet,
    inReviewSheet,
    itemCount,
    blockAppearance,
    setAppearance,
    isCutRow,
    isQuestionBox,
    isQuestionSide,
    isOxCards,
    isOxChips,
    isTextOptions,
    isOptionsRow,
    isMatchMany,
    isChooseBoxes,
    isAnswerBox,
    isMapOptions,
    isShortTextRow,
    hasMedia,
    optionAssetIds,
  }
}
