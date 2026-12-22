import { useMemo, useState, type ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { useStudyGuide } from '../study-guide/index.ts'
import type { EbookCoreKit, ResolvedOptionalCapabilities } from '../kit/contract.ts'
import { itemHintId, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseRevealOnCheckIds,
  extractGradableItems,
  gradeExerciseBlock,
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
import { EbookFlagSvg } from './flags.tsx'
import { usePageMaterials } from './page-materials.tsx'

const LEADING_PUNCT_RE = /^([?,.:;!)\]}\u3002\uFF1F\uFF0C\uFF01\uFF1A\uFF1B\uFF09\uFF3D\u300D\u300F\u3009\u300B\u201D\u2019]+)/

export function extractLeadingPunctuation(text: string | undefined): { leading: string; rest: string } {
  if (!text) return { leading: '', rest: '' }
  const match = LEADING_PUNCT_RE.exec(text)
  if (!match || !match[1]) return { leading: '', rest: text }
  return { leading: match[1], rest: text.slice(match[1].length) }
}

export function NumberedRow({
  number,
  children,
  className,
}: {
  number: ReactNode
  children: ReactNode
  className?: string
}): ReactNode {
  return (
    <div data-numbered-row="" className={`flex items-baseline gap-2 ${className ?? ''}`}>
      <span className="shrink-0">{number}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

const EXAM_DIRECTIVE_END_RE =
  /(?:고르십시오|답하십시오|쓰십시오|찾으십시오|마시오|고르세요)\.?(\s*[(\uFF08][^)\uFF09]*\d+\s*점[^)\uFF09]*[)\uFF09])?\s*$/
const BULLET_PARAGRAPH_RE = /^\s*[●•·▪▣\-–]/

export type ExamStemKind = 'directive' | 'material'

export function classifyExamStem(source: string | undefined): ExamStemKind | undefined {
  if (!source) return undefined
  const trimmed = source.trim()
  if (trimmed.length === 0) return undefined
  return EXAM_DIRECTIVE_END_RE.test(trimmed) ? 'directive' : 'material'
}

export function BilingualPrompt({
  source,
  translated,
  className,
  preserveLines = false,
  stemKind,
}: {
  source?: string
  translated?: string
  className: string
  preserveLines?: boolean
  stemKind?: ExamStemKind
}): ReactNode {
  const host = useHost()
  if (!source && !translated) return null
  const lines = preserveLines ? 'whitespace-pre-line ' : ''
  if (!source) {
    return (
      <span lang={host.translationLang} className={`${lines}${className}`}>
        {translated ? renderInlineEmphasis(translated) : null}
      </span>
    )
  }
  if (preserveLines && source.includes('\n\n')) {
    const paragraphs = source.split(/\n{2,}/)
    return (
      <span className="flex min-w-0 flex-col gap-2.5">
        {paragraphs.map((para, idx) => {
          const isDirective = idx === 0 && EXAM_DIRECTIVE_END_RE.test(para.trim())
          const isBullet = BULLET_PARAGRAPH_RE.test(para)
          const paraKind: ExamStemKind | undefined = isDirective ? 'directive' : isBullet ? undefined : 'material'
          return (
            <span
              key={idx}
              data-exam-stem={paraKind}
              className={`${lines}${isDirective ? className : isBullet ? 'text-pretty text-sm font-normal leading-relaxed' : 'text-pretty text-base font-normal leading-relaxed'}`}
            >
              {renderInlineEmphasis(para)}
            </span>
          )
        })}
        {translated ? (
          <span lang={host.translationLang} className={`${lines}eb-muted-ink text-pretty text-sm`}>
            {renderInlineEmphasis(translated)}
          </span>
        ) : null}
      </span>
    )
  }
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span data-exam-stem={stemKind} className={`${lines}${className}`}>
        {renderInlineEmphasis(source)}
      </span>
      {translated ? (
        <span lang={host.translationLang} className={`${lines}eb-muted-ink text-pretty text-sm`}>
          {renderInlineEmphasis(translated)}
        </span>
      ) : null}
    </span>
  )
}

export function renderItemMedia(
  host: EbookRuntimeHost,
  media: { flagCode?: string; assetId?: string; alt?: string },
  alt: string,
  size?: 'large',
): ReactNode {
  if (media.flagCode) return <EbookFlagSvg code={media.flagCode} />
  if (media.assetId) {
    const src = host.resolveMediaUrl(media.assetId)
    const meta = host.resolveMediaMeta?.(media.assetId)
    const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
    const rawAlt = useMetaAlt ? meta!.alt! : (media.alt ?? meta?.alt ?? alt)
    const resolvedAlt = stripInlineEmphasis(rawAlt)
    const aspectStyle =
      meta?.width && meta?.height ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` } : undefined
    if (size === 'large') {
      if (src) {
        return (
          <img
            src={src}
            alt={resolvedAlt}
            data-media-size="large"
            data-media-slot={media.assetId}
            className="max-h-56 w-auto max-w-full shrink-0 rounded-lg object-contain"
          />
        )
      }
      return (
        <div
          role="img"
          aria-label={resolvedAlt}
          lang={useMetaAlt ? host.translationLang : undefined}
          data-media-size="large"
          data-media-slot={media.assetId}
          style={aspectStyle}
          className="eb-image-placeholder flex min-h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border p-3 text-center text-xs"
        >
          <span className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
        </div>
      )
    }
    if (src) {
      return (
        <img
          src={src}
          alt={resolvedAlt}
          data-media-size="default"
          data-media-slot={media.assetId}
          className="size-8 shrink-0 rounded object-cover"
        />
      )
    }
    if (media.alt || meta?.alt) {
      return (
        <div
          role="img"
          aria-label={resolvedAlt}
          lang={useMetaAlt ? host.translationLang : undefined}
          data-media-size="default"
          data-media-slot={media.assetId}
          style={aspectStyle}
          className="eb-image-placeholder flex min-h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border p-2 text-center text-xs sm:w-32"
        >
          <span className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
        </div>
      )
    }
  }
  return null
}

function ungradedAnswerIds(block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>): Set<string> {
  const ids = new Set<string>()
  if (block.kind === 'exercise-choice') {
    for (const item of exerciseBlockItems(block.payload)) if (item.ungraded === true) ids.add(item.itemId)
  } else if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      for (const segment of exerciseFillItemSegments(item)) {
        if (segment.kind === 'blank' && segment.open === true && segment.given !== true) ids.add(segment.blankId)
      }
    }
  } else if (block.kind === 'exercise-table') {
    for (const row of block.payload.rows) for (const cell of row.cells) if (cell.kind === 'check') ids.add(cell.itemId)
  }
  return ids
}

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
  blockPromptParts: { source?: string; translated?: string }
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

function cleanItemSourceLabel(raw: string | undefined, fallbackNumber: number): string {
  if (raw !== undefined) {
    const cleaned = raw.trim().replace(/^[(\s]+|[)\s.]+$/g, '')
    if (cleaned.length > 0) return cleaned
  }
  return String(fallbackNumber)
}

interface QuestionGroupInfo {
  label: string
  targetIds: readonly string[]
}

function buildQuestionGroups(block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>): QuestionGroupInfo[] {
  const groups: QuestionGroupInfo[] = []
  let seq = 0
  if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (isExerciseFillContextItem(item)) continue
      const targetIds =
        item.segments !== undefined || item.lines !== undefined
          ? exerciseFillItemSegments(item).flatMap((seg) => {
              if (seg.kind === 'text' || seg.given === true) return []
              if (seg.kind === 'blank' && seg.open === true) return []
              return [seg.kind === 'blank' ? seg.blankId : seg.choiceId]
            })
          : [item.itemId]
      if (targetIds.length === 0) continue
      seq += 1
      groups.push({ label: cleanItemSourceLabel(item.sourceLabel, seq), targetIds })
    }
    return groups
  }
  if (block.kind === 'exercise-choice' || block.kind === 'exercise-order' || block.kind === 'exercise-write') {
    for (const item of exerciseBlockItems(block.payload)) {
      if ('given' in item && item.given === true) continue
      seq += 1
      const label = 'sourceLabel' in item ? item.sourceLabel : undefined
      groups.push({ label: cleanItemSourceLabel(label, seq), targetIds: [item.itemId] })
    }
    return groups
  }
  if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) {
      if (item.given === true) continue
      seq += 1
      groups.push({ label: cleanItemSourceLabel(item.sourceLabel, seq), targetIds: [item.itemId] })
    }
    return groups
  }
  return groups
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
  const liveGrade = embed?.grade ?? gradeExerciseBlock(block, answersByItem, { availableMediaAssetIds, availableTrackKeys, replayCues, materialBlocksById })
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
  const showCheckButton =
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
  const retryMode = strategies.question.retryIncorrectAndReveal === true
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

  const hasUnrevealedWrong = retryMode && incorrectCheckedIds.some((id) => !activeRevealedWrongIds.has(id))
  const revealWrongAnswers = () => {
    if (!retryMode || incorrectCheckedIds.length === 0) return
    const next = new Set(activeRevealedWrongIds)
    const newlyRevealedIds = new Set<string>()
    for (const id of incorrectCheckedIds) {
      if (!next.has(id)) {
        next.add(id)
        newlyRevealedIds.add(id)
      }
    }
    setRevealedWrongIds(next)
    const countSource = newlyRevealedIds.size > 0 ? newlyRevealedIds : next
    const revealedQuestions =
      questionGroups.length > 0
        ? questionGroups.filter((g) => g.targetIds.some((id) => countSource.has(id))).length
        : countSource.size
    setLastRevealedCount(revealedQuestions > 0 ? revealedQuestions : countSource.size)
  }

  const isAnswerRevealed = (itemId: string) =>
    retryMode && activeRevealedWrongIds.has(itemId) && statusOf(itemId) === 'incorrect'

  let scoreOverride: { correct: number; total: number } | null = null
  if (retryMode && anyChecked && block.kind === 'exercise-fill') {
    let totalQuestions = 0
    let correctQuestions = 0
    let hasMultiBlank = false
    for (const group of questionGroups) {
      if (group.targetIds.length > 1) hasMultiBlank = true
      if (group.targetIds.some((id) => liveStatusOf(id) === 'unavailable_media')) continue
      totalQuestions += 1
      if (group.targetIds.every((id) => checkedIds.has(id) && liveStatusOf(id) === 'correct')) {
        correctQuestions += 1
      }
    }
    if (hasMultiBlank && totalQuestions > 0) {
      scoreOverride = { correct: correctQuestions, total: totalQuestions }
    }
  }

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
          if (group.targetIds.some((id) => checkedIds.has(id) && liveStatusOf(id) === 'incorrect')) {
            wrongLabels.push(group.label)
          }
        }
      } else {
        liveGrade.items.forEach((entry, idx) => {
          if (checkedIds.has(entry.itemId) && entry.status === 'incorrect') {
            wrongLabels.push(String(idx + 1))
          }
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
    lockedOf: (itemId) => {
      if (!showCheckButton || !checkedIds.has(itemId)) return false
      if (!retryMode) return true
      return liveStatusOf(itemId) !== 'incorrect' || activeRevealedWrongIds.has(itemId)
    },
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
