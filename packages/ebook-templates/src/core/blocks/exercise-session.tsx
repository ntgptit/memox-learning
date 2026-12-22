import { useMemo, type ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { useStudyGuide } from '../study-guide/index.ts'
import type { EbookCoreKit, ResolvedOptionalCapabilities } from '../kit/contract.ts'
import { itemHintId, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseRevealOnCheckIds,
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
    const resolvedAlt = stripInlineEmphasis(media.alt ?? meta?.alt ?? alt)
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
          data-media-size="large"
          data-media-slot={media.assetId}
          style={aspectStyle}
          className="eb-image-placeholder flex min-h-24 w-40 shrink-0 items-center justify-center rounded-lg border border-dashed border-border p-3 text-center text-xs"
        >
          {renderInlineEmphasis(media.alt ?? meta?.alt ?? alt)}
        </div>
      )
    }
    if (src) return <img src={src} alt={resolvedAlt} className="size-8 shrink-0 rounded object-cover" />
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
  unavailableMediaCount: number
  reset: ReturnType<typeof useResetConfirm>
  blockRef: { blockId: string; exerciseVersion: number }
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  lockedOf: (itemId: string) => boolean
  isRevealed: (itemId: string) => boolean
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
    unavailableMediaCount: liveGrade.unavailableMediaCount,
    reset,
    blockRef,
    statusOf,
    lockedOf: (itemId) => showCheckButton && checkedIds.has(itemId),
    isRevealed: (itemId) => checkedIds.has(itemId),
    refOf: (itemId) => ({ blockId: block.blockId, itemId, exerciseVersion: block.exerciseVersion }),
    hintIdOf: (item) => itemHintId(domIdPrefix, item),
    itemPromptPartsOf: (itemId, inlinePrompt) => bilingualText(host, inlinePrompt, translationKey.itemPrompt(block.blockId, itemId)),
    changeAnswer,
    handleResetConfirm: () => {
      reset.clearReset()
      if (host.onResetBlockImmediate) {
        host.onResetBlockImmediate(blockRef)
        return
      }
      host.onRequestResetBlock(blockRef)
    },
  }
}
