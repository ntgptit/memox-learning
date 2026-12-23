import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useHost, useKit } from '../kit/context.tsx'
import { BookChoiceButton, BookGradeBadge, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  exerciseFillItemSegments, isExerciseFillAllGivenItem, isExerciseFillContextItem, translationKey,
  type EbookAnswerValue, type EbookItemGradeStatus, type ExerciseFillSegment, type ExerciseItemGroup,
} from '../schema/index.ts'
import { bilingualText } from './content-blocks.tsx'
import { ItemMaterials } from './page-materials.tsx'

const CIRCLED_ONE = 0x2460
const CIRCLED_MAX = 20

export function circledNumber(value: number): string {
  return value >= 1 && value <= CIRCLED_MAX ? String.fromCodePoint(CIRCLED_ONE + value - 1) : String(value)
}

type NumberableExerciseItem = {
  itemId: string
  isContext?: boolean
  given?: boolean
  segments?: readonly ExerciseFillSegment[]
  lines?: ReadonlyArray<{ lineId?: string; segments?: readonly ExerciseFillSegment[] }>
}

function isUnnumberedExerciseItem(item: NumberableExerciseItem): boolean {
  const fillLines = item.lines?.filter((line): line is { segments: readonly ExerciseFillSegment[] } => line.segments !== undefined)
  const fillShape = { isContext: item.isContext, segments: item.segments, lines: fillLines }
  if (isExerciseFillContextItem(fillShape) || item.given === true || isExerciseFillAllGivenItem(fillShape)) return true
  if (item.segments !== undefined || (fillLines !== undefined && fillLines.length > 0)) {
    return exerciseFillItemSegments(fillShape).some((seg) => seg.kind !== 'text' && seg.label !== undefined)
  }
  return false
}

export function computeItemNumbers(
  items: ReadonlyArray<NumberableExerciseItem>,
  groups: readonly ExerciseItemGroup[] | undefined,
): Array<number | string | null> {
  return numberItems(items, groups).map((entry) => (entry === null ? null : entry.group === null ? entry.number : circledNumber(entry.number)))
}

export function computeItemLabels(
  items: ReadonlyArray<NumberableExerciseItem>,
  groups: readonly ExerciseItemGroup[] | undefined,
): Array<string | null> {
  return numberItems(items, groups).map((entry) =>
    entry === null ? null : entry.group === null ? String(entry.number) : `(${String(entry.group)})${circledNumber(entry.number)}`,
  )
}

function numberItems(
  items: ReadonlyArray<NumberableExerciseItem>,
  groups: readonly ExerciseItemGroup[] | undefined,
): Array<{ group: number | null; number: number } | null> {
  const groupOf = new Map<string, number>()
  for (const [groupIdx, group] of (groups ?? []).entries()) {
    for (const itemId of group.itemIds) groupOf.set(itemId, groupIdx + 1)
  }
  const counters = new Map<number, number>()
  let ungrouped = 0
  return items.map((item) => {
    if (isUnnumberedExerciseItem(item)) return null
    const group = groupOf.get(item.itemId)
    if (group === undefined) {
      ungrouped += 1
      return { group: null, number: ungrouped }
    }
    const next = (counters.get(group) ?? 0) + 1
    counters.set(group, next)
    return { group, number: next }
  })
}

function GroupStimulus({
  blockId,
  group,
  groupNumber,
  pictureLeft = false,
}: {
  blockId: string
  group: ExerciseItemGroup
  groupNumber: number
  pictureLeft?: boolean
}): ReactNode {
  const host = useHost()
  const parts = group.prompt === undefined ? {} : bilingualText(host, group.prompt, translationKey.groupPrompt(blockId, group.groupId))
  const src = group.assetId ? host.resolveMediaUrl(group.assetId) : null
  const meta = group.assetId ? host.resolveMediaMeta?.(group.assetId) : undefined
  const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
  const rawAlt =
    (host.showTranslation ? host.translations[translationKey.groupAlt(blockId, group.groupId)] : undefined) ??
    (useMetaAlt ? meta!.alt! : undefined) ??
    group.alt ??
    meta?.alt
  const resolvedAlt = stripInlineEmphasis(rawAlt) ?? host.t('ebook.exercise.groupPicture', { n: groupNumber })
  const aspectStyle =
    meta?.width && meta?.height ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` } : undefined
  if (!parts.source && !parts.translated && !group.assetId) return null
  return (
    <div
      data-group-stimulus={group.groupId}
      className={
        pictureLeft
          ? 'eb-group-stimulus flex flex-col gap-2'
          : 'eb-group-stimulus flex flex-col gap-2 rounded-xl border p-3 sm:p-4'
      }
    >
      {group.assetId ? (
        src ? (
          <img
            src={src}
            alt={resolvedAlt}
            data-media-slot={group.assetId}
            className="mx-auto max-h-80 w-auto max-w-full rounded-lg object-contain"
          />
        ) : (
          <div
            role="img"
            aria-label={resolvedAlt}
            lang={host.showTranslation && (host.translations[translationKey.groupAlt(blockId, group.groupId)] || useMetaAlt) ? host.translationLang : undefined}
            data-media-slot={group.assetId}
            style={aspectStyle}
            className="eb-image-placeholder flex min-h-24 w-full items-center justify-center rounded-lg border border-dashed border-border p-3 text-center text-xs"
          >
            {rawAlt ? renderInlineEmphasis(rawAlt) : null}
          </div>
        )
      ) : null}
      {parts.source ? <p className="whitespace-pre-line text-pretty text-base leading-relaxed">{renderInlineEmphasis(parts.source)}</p> : null}
      {parts.translated ? (
        <p
          lang={host.translationLang}
          className={parts.source ? 'eb-muted-ink whitespace-pre-line text-pretty text-sm' : 'whitespace-pre-line text-pretty text-base leading-relaxed'}
        >
          {renderInlineEmphasis(parts.translated)}
        </p>
      ) : null}
    </div>
  )
}

function renderGroupMaterials(group: ExerciseItemGroup): ReactNode {
  if (group.materialBlockIds === undefined || group.materialBlockIds.length === 0) return undefined
  return (
    <div data-group-materials={group.groupId} className="flex flex-col gap-3">
      <ItemMaterials ids={group.materialBlockIds} />
    </div>
  )
}

export function ExerciseItemGroups({
  blockId, appearance, mediaSize, groups, itemIds, rows,
}: {
  blockId: string
  appearance?: string
  mediaSize?: string
  groups: readonly ExerciseItemGroup[]
  itemIds: readonly string[]
  rows: readonly ReactNode[]
}): ReactNode {
  const { coreKit, strategies } = useKit()
  const rowById = new Map(itemIds.map((itemId, idx) => [itemId, rows[idx]]))
  const CustomItemGroups = strategies.question.ItemGroups
  if (CustomItemGroups !== undefined) {
    return (
      <CustomItemGroups
        blockId={blockId}
        appearance={appearance}
        mediaSize={mediaSize}
        groups={groups.map((group, groupIdx) => ({
          groupId: group.groupId,
          index: groupIdx,
          alt: group.alt,
          numberHidden: group.numberHidden,
          mediaPlacement: group.mediaPlacement,
          mediaWidthPercent: group.mediaWidthPercent,
          materials: renderGroupMaterials(group),
          renderStimulus: (opts) => (
            <GroupStimulus blockId={blockId} group={group} groupNumber={groupIdx + 1} pictureLeft={opts?.framed === false} />
          ),
          items: group.itemIds.map((itemId) => rowById.get(itemId)),
        }))}
      />
    )
  }
  return (
    <div data-groups-appearance={appearance} data-media-size={mediaSize} className="flex flex-col gap-6">
      {groups.map((group, groupIdx) => {
        const numberId = `${blockId}-group-${String(groupIdx + 1)}`
        return (
          <div key={group.groupId} data-item-group={group.groupId} role="group" aria-labelledby={numberId} className="flex flex-col gap-3">
            {renderGroupMaterials(group)}
            <div className="flex items-start gap-2">
              <span id={numberId} data-item-group-number="" className="shrink-0">
                <coreKit.ItemNumber value={groupIdx + 1} />
              </span>
              <div className="min-w-0 flex-1">
                <GroupStimulus blockId={blockId} group={group} groupNumber={groupIdx + 1} />
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:pl-9">{group.itemIds.map((itemId) => rowById.get(itemId))}</div>
          </div>
        )
      })}
    </div>
  )
}

export function FillChoiceSegment({
  choiceId,
  options,
  answer,
  status,
  hideInlineBadge = false,
  correctOptionId,
  disabled,
  ariaLabel,
  trailing,
  describedBy,
  onPick,
  host,
}: {
  choiceId: string
  options: ReadonlyArray<{ optionId: string; label: string }>
  answer: EbookAnswerValue | undefined
  status: EbookItemGradeStatus | undefined
  hideInlineBadge?: boolean
  correctOptionId?: string
  disabled: boolean
  ariaLabel: string
  trailing?: string
  describedBy?: string
  onPick: (optionId: string) => void
  host: EbookRuntimeHost
}): ReactNode {
  const picked = answer?.kind === 'choice' ? answer.optionIds[0] : undefined
  return (
    <span data-fill-choice={choiceId} data-grade-status={status} className="inline-flex max-w-full flex-wrap items-baseline gap-1.5">
      <span className="inline-flex max-w-full items-baseline">
        <span role="group" aria-label={stripInlineEmphasis(ariaLabel)} aria-describedby={describedBy} className="inline-flex min-w-0 flex-wrap items-center gap-1">
          {options.map((opt, optIdx) => {
            const isSelected = picked === opt.optionId
            const isCorrectRevealed = correctOptionId === opt.optionId
            const isWrongSelected = status === 'incorrect' && isSelected
            const isCorrectSelected = status === 'correct' && isSelected
            const button = (
              <span
                key={opt.optionId}
                data-correct-answer={isCorrectRevealed ? 'true' : undefined}
                data-choice-wrong={isWrongSelected ? 'true' : undefined}
                data-choice-correct-revealed={isCorrectRevealed ? 'true' : undefined}
                data-choice-correct-selected={isCorrectSelected ? 'true' : undefined}
                className="eb-fill-choice-opt inline-flex items-center"
              >
                <BookChoiceButton
                  compact
                  disabled={disabled}
                  selected={isSelected}
                  onClick={() => onPick(opt.optionId)}
                >
                  {renderInlineEmphasis(opt.label)}
                  {isWrongSelected ? (
                    <span className="sr-only"> {host.t('ebook.grade.incorrect')}</span>
                  ) : null}
                  {isCorrectSelected ? (
                    <span aria-hidden="true" className="ml-1 font-bold text-[var(--eb-grade-correct-ink)]">
                      ✓
                    </span>
                  ) : null}
                  {isCorrectRevealed ? (
                    <span data-revealed-correct="" className="ml-1 font-bold text-[var(--eb-grade-correct-ink)]">
                      ✓<span className="sr-only"> {host.t('ebook.exercise.correctOptionMark')}</span>
                    </span>
                  ) : null}
                </BookChoiceButton>
              </span>
            )
            if (!trailing || optIdx !== options.length - 1) return button
            return (
              <span key={opt.optionId} className="inline-flex min-w-0 max-w-full items-center">
                {button}
                <span data-fill-choice-trailing="" className="shrink-0">{trailing}</span>
              </span>
            )
          })}
        </span>
      </span>
      {!hideInlineBadge && status && status !== 'unavailable_media' ? (
        <BookGradeBadge status={status} label={host.t(`ebook.grade.${status}`)} />
      ) : null}
    </span>
  )
}
