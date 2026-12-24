import { useMemo, useState } from 'react'

import type { BilingualParts } from '../explanation/lang-attrs.ts'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { useStudyGuide } from '../study-guide/index.ts'
import type { EbookCoreKit, ResolvedOptionalCapabilities } from '../kit/contract.ts'
import { itemHintId } from '../primitives/index.ts'
import {
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseRevealOnCheckIds,
  extractGradableItems,
  gradeExerciseBlock,
  hasNonGivenFillTarget,
  isExerciseFillContextItem,
  translationKey,
  type EbookAnswerValue,
  type EbookBlockGradeResult,
  type EbookExerciseBlock,
  type EbookItemGradeStatus,
} from '../schema/index.ts'
import type { EbookStrategies } from '../strategies/contracts.ts'
import { bilingualText } from './content-blocks.tsx'
import { answerSignature, isAnswered, isCheckableStatus, useResetConfirm } from './exercise-footer.tsx'
import { circledNumber } from './exercise-groups.tsx'
import {
  BilingualPrompt, buildQuestionGroups, classifyExamStem, extractLeadingPunctuation,
  NumberedRow, renderItemMedia, ungradedAnswerIds, type ExamStemKind,
} from './exercise-session-helpers.tsx'
import { usePageMaterials } from './page-materials.tsx'

export { BilingualPrompt, classifyExamStem, extractLeadingPunctuation, NumberedRow, renderItemMedia, type ExamStemKind }

export interface ExerciseEmbed {
  partId: string
  label: string
  numbered: boolean
  grade: EbookBlockGradeResult
  onAnswer: () => void
}

export interface ExerciseSession {
  host: EbookRuntimeHost
  answerHost: EbookRuntimeHost
  coreKit: EbookCoreKit
  capabilities: ResolvedOptionalCapabilities
  strategies: EbookStrategies
  mode: 'crafted' | 'reading' | 'sheet'
  domIdPrefix: string
  blockPrompt: string | undefined
  blockPromptParts: BilingualParts
  answersByItem: Record<string, EbookAnswerValue | undefined>
  anyOutdated: boolean
  anyChecked: boolean
  answeredCount: number
  checkedCount: number
  canReset: boolean
  showCheckButton: boolean
  pendingCheckableCount: number
  grade: EbookBlockGradeResult | null
  scoreOverride: { correct: number; total: number } | null
  hasUnrevealedWrong: boolean
  revealWrongAnswers: () => void
  statusAnnouncement: string
  unavailableMediaCount: number
  reset: ReturnType<typeof useResetConfirm>
  blockRef: { blockId: string; exerciseVersion: number }
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  lockedOf: (itemId: string) => boolean
  isRevealed: (itemId: string) => boolean
  isAnswerRevealed: (itemId: string) => boolean
  referenceAnswerOf: (itemId: string) => string | undefined
  spacingNoteOf: (itemId: string) => string | undefined
  refOf: (itemId: string) => { blockId: string; itemId: string; exerciseVersion: number }
  hintIdOf: (item: { itemId: string; hint?: string }) => string | undefined
  itemPromptPartsOf: (itemId: string, inlinePrompt?: string) => { source?: string; translated?: string }
  changeAnswer: EbookRuntimeHost['onAnswerChange']
  handleResetConfirm: () => void
}

export function useExerciseSession(
  block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>,
  embed?: ExerciseEmbed,
): ExerciseSession {
  const { coreKit: baseKit, capabilities, strategies } = useKit()
  const embedNumbered = embed?.numbered
  const coreKit = useMemo(() => {
    if (embedNumbered === undefined) return baseKit
    const BaseItemNumber = baseKit.ItemNumber
    const ItemNumber = embedNumbered
      ? ({ value }: { value: number | string }) => <BaseItemNumber value={typeof value === 'number' ? circledNumber(value) : value} />
      : () => null
    return { ...baseKit, ItemNumber }
  }, [baseKit, embedNumbered])
  const host = useHost()
  const { mode, availableMediaAssetIds, availableTrackKeys, replayCues } = useEbookRenderContext()
  const materialBlocksById = usePageMaterials()
  const domIdPrefix = embed ? `${block.blockId}~${embed.partId}` : block.blockId

  const answersByItem: Record<string, EbookAnswerValue | undefined> = {}
  const checkedIds = new Set<string>()
  let anyOutdated = false

  const readAnswer = (itemId: string) => {
    const state = host.answers[`${block.blockId}:${itemId}`]
    if (!state) return undefined
    if (state.outdated || state.exerciseVersion !== block.exerciseVersion) {
      anyOutdated = true
      return undefined
    }
    if (state.checked) checkedIds.add(itemId)
    return state.value
  }

  if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) {
      if (item.given === true) continue
      answersByItem[item.itemId] = readAnswer(item.itemId)
    }
  } else if (block.kind === 'exercise-table') {
    for (const row of block.payload.rows) {
      for (const cell of row.cells) if (cell.kind !== 'static') answersByItem[cell.itemId] = readAnswer(cell.itemId)
    }
  } else if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (isExerciseFillContextItem(item)) continue
      if (item.segments !== undefined || item.lines !== undefined) {
        for (const segment of exerciseFillItemSegments(item)) {
          if (segment.kind === 'text' || segment.given === true) continue
          if (segment.kind === 'blank') answersByItem[segment.blankId] = readAnswer(segment.blankId)
          if (segment.kind === 'choice') answersByItem[segment.choiceId] = readAnswer(segment.choiceId)
        }
      } else {
        answersByItem[item.itemId] = readAnswer(item.itemId)
      }
    }
  } else if (block.kind === 'exercise-choice') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (item.given === true) continue
      answersByItem[item.itemId] = readAnswer(item.itemId)
    }
  } else {
    for (const item of exerciseBlockItems(block.payload)) answersByItem[item.itemId] = readAnswer(item.itemId)
  }

  const ungradedIds = ungradedAnswerIds(block)
  const anyChecked = [...checkedIds].some((itemId) => !ungradedIds.has(itemId))
  const answeredCount = Object.values(answersByItem).filter(isAnswered).length
  const canReset = answeredCount > 0 || checkedIds.size > 0
  const reset = useResetConfirm(answerSignature(answersByItem), canReset)
  const changeAnswer: EbookRuntimeHost['onAnswerChange'] = (ref, value) => {
    reset.clearReset()
    embed?.onAnswer()
    host.onAnswerChange(ref, value)
  }
  const answerHost: EbookRuntimeHost = { ...host, onAnswerChange: changeAnswer }
  const liveGrade =
    embed?.grade ?? gradeExerciseBlock(block, answersByItem, { availableMediaAssetIds, availableTrackKeys, replayCues, materialBlocksById })
  const liveStatusOf = (itemId: string) => liveGrade.items.find((i) => i.itemId === itemId)?.status
  const statusOf = (itemId: string) => {
    const status = liveStatusOf(itemId)
    if (status === 'unavailable_media') return status
    if (block.kind === 'exercise-write' || ungradedIds.has(itemId)) return undefined
    return checkedIds.has(itemId) ? status : undefined
  }
  const revealIds = exerciseRevealOnCheckIds(block)
  const pendingCheckableCount = Object.entries(answersByItem).filter(
    ([itemId, value]) =>
      isAnswered(value) &&
      !checkedIds.has(itemId) &&
      liveStatusOf(itemId) !== 'unavailable_media' &&
      (revealIds.has(itemId) || (block.kind !== 'exercise-write' && isCheckableStatus(liveStatusOf(itemId)))),
  ).length
  const studyGuide = useStudyGuide()
  const writeShowingAllModelGrids =
    block.kind === 'exercise-write' &&
    mode === 'crafted' &&
    (block.payload.surface ?? 'default') === 'notebook' &&
    studyGuide.isBlockGuideVisible(block.blockId) &&
    block.payload.items.length > 0 &&
    block.payload.items.every((item) => item.displayModelInGrid === true && item.sampleAnswer !== undefined)
  const workedExampleGuideOpen =
    studyGuide.mode === 'worked-example' &&
    studyGuide.isBlockGuideVisible(block.blockId) &&
    pendingCheckableCount === 0 &&
    !anyChecked &&
    !canReset
  const isSampleOnlyFill =
    block.kind === 'exercise-fill' && !hasNonGivenFillTarget(exerciseBlockItems(block.payload))
  const showCheckButton =
    !isSampleOnlyFill &&
    !writeShowingAllModelGrids &&
    !workedExampleGuideOpen &&
    (revealIds.size > 0 ||
      (block.kind !== 'exercise-write' &&
        (block.kind !== 'exercise-table' ||
          block.payload.rows.some((row) =>
            row.cells.some((cell) => cell.kind === 'input' && (cell.acceptedAnswers?.length ?? 0) > 0),
          ))))
  const blockRef = { blockId: block.blockId, exerciseVersion: block.exerciseVersion }
  const blockPromptParts = bilingualText(host, block.payload.prompt, translationKey.prompt(block.blockId))
  const blockPrompt = embed ? embed.label : (blockPromptParts.source ?? blockPromptParts.translated)
  const behavior = strategies.exerciseBehavior
  const [revealedWrongIds, setRevealedWrongIds] = useState<ReadonlySet<string>>(() => new Set())
  const [lastRevealedCount, setLastRevealedCount] = useState<number>(0)
  const activeRevealedWrongIds = canReset ? revealedWrongIds : new Set<string>()
  const activeRevealedCount = canReset ? lastRevealedCount : 0

  const referenceById = useMemo(() => {
    const map = new Map<string, string>()
    for (const entry of extractGradableItems(block)) {
      if (entry.referenceAnswer?.kind === 'text') map.set(entry.itemId, entry.referenceAnswer.value)
    }
    return map
  }, [block])

  const incorrectCheckedIds: string[] = []
  for (const id of checkedIds) {
    if (liveStatusOf(id) === 'incorrect') incorrectCheckedIds.push(id)
  }

  const questionGroups = buildQuestionGroups(block)
  const hasUnrevealedWrong = behavior.canRevealWrongAnswers({ incorrectCheckedIds, revealedWrongIds: activeRevealedWrongIds })
  const revealWrongAnswers = () => {
    const update = behavior.computeRevealUpdate({ incorrectCheckedIds, revealedWrongIds: activeRevealedWrongIds, questionGroups })
    if (update === null) return
    setRevealedWrongIds(update.nextRevealedIds)
    setLastRevealedCount(update.revealedCount)
  }
  const isAnswerRevealed = (itemId: string) =>
    behavior.isItemAnswerRevealed({ itemId, displayStatus: statusOf(itemId), revealedWrongIds: activeRevealedWrongIds })
  const scoreOverride = behavior.computeScoreOverride({
    blockKind: block.kind,
    anyChecked,
    questionGroups,
    checkedIds,
    liveStatusOf,
  })

  let statusAnnouncement = ''
  if (activeRevealedCount > 0 && activeRevealedWrongIds.size > 0) {
    statusAnnouncement = host.t('ebook.exercise.answersRevealed', { count: activeRevealedCount })
  } else if (anyChecked && liveGrade.gradableCount > 0) {
    const total = scoreOverride ? scoreOverride.total : liveGrade.gradableCount
    const correct = scoreOverride ? scoreOverride.correct : liveGrade.correctCount
    const summary = host.t('ebook.exercise.statusSummary', { correct, total })
    if (incorrectCheckedIds.length === 0) {
      statusAnnouncement = summary
    } else {
      const wrongLabels: string[] = []
      if (questionGroups.length > 0) {
        for (const group of questionGroups) {
          if (group.targetIds.some((id) => checkedIds.has(id) && liveStatusOf(id) === 'incorrect')) wrongLabels.push(group.label)
        }
      } else {
        liveGrade.items.forEach((entry, idx) => {
          if (checkedIds.has(entry.itemId) && entry.status === 'incorrect') wrongLabels.push(String(idx + 1))
        })
      }
      statusAnnouncement =
        wrongLabels.length > 0
          ? `${summary} ${host.t('ebook.exercise.statusIncorrectList', { items: wrongLabels.join(', ') })}`
          : summary
    }
  }

  return {
    host,
    answerHost,
    coreKit,
    capabilities,
    strategies,
    mode,
    domIdPrefix,
    blockPrompt,
    blockPromptParts,
    answersByItem,
    anyOutdated,
    anyChecked,
    answeredCount,
    checkedCount: checkedIds.size,
    canReset,
    showCheckButton,
    pendingCheckableCount,
    grade: anyChecked ? liveGrade : null,
    scoreOverride,
    hasUnrevealedWrong,
    revealWrongAnswers,
    statusAnnouncement,
    unavailableMediaCount: liveGrade.unavailableMediaCount,
    reset,
    blockRef,
    statusOf,
    lockedOf: (itemId) =>
      behavior.isItemLocked({
        showCheckButton,
        isChecked: checkedIds.has(itemId),
        liveStatus: liveStatusOf(itemId),
        isRevealedWrong: activeRevealedWrongIds.has(itemId),
      }),
    isRevealed: (itemId) => checkedIds.has(itemId),
    isAnswerRevealed,
    referenceAnswerOf: (itemId) => referenceById.get(itemId),
    spacingNoteOf: (itemId) => {
      if (!checkedIds.has(itemId) || liveStatusOf(itemId) !== 'correct') return undefined
      return liveGrade.items.find((entry) => entry.itemId === itemId)?.matchedNormalizedForm
    },
    refOf: (itemId) => ({ blockId: block.blockId, itemId, exerciseVersion: block.exerciseVersion }),
    hintIdOf: (item) => itemHintId(domIdPrefix, item),
    itemPromptPartsOf: (itemId, inlinePrompt) => bilingualText(host, inlinePrompt, translationKey.itemPrompt(block.blockId, itemId)),
    changeAnswer: (ref, value) => {
      if (lastRevealedCount > 0) setLastRevealedCount(0)
      changeAnswer(ref, value)
    },
    handleResetConfirm: () => {
      reset.clearReset()
      setRevealedWrongIds(new Set())
      setLastRevealedCount(0)
      if (host.onResetBlockImmediate) {
        host.onResetBlockImmediate(blockRef)
        return
      }
      host.onRequestResetBlock(blockRef)
    },
  }
}
