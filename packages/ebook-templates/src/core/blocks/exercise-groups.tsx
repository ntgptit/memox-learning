import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useHost, useKit } from '../kit/context.tsx'
import { BookChoiceButton, BookGradeBadge, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  isExerciseFillContextItem,
  translationKey,
  type EbookAnswerValue,
  type EbookItemGradeStatus,
  type ExerciseItemGroup,
} from '../schema/index.ts'
import { bilingualText } from './content-blocks.tsx'

const CIRCLED_ONE = 0x2460
const CIRCLED_MAX = 20

export function circledNumber(value: number): string {
  return value >= 1 && value <= CIRCLED_MAX ? String.fromCodePoint(CIRCLED_ONE + value - 1) : String(value)
}

export function computeItemNumbers(
  items: ReadonlyArray<{ itemId: string; isContext?: boolean }>,
  groups: readonly ExerciseItemGroup[] | undefined,
): Array<number | string | null> {
  return numberItems(items, groups).map((entry) => (entry === null ? null : entry.group === null ? entry.number : circledNumber(entry.number)))
}

export function computeItemLabels(
  items: ReadonlyArray<{ itemId: string; isContext?: boolean }>,
  groups: readonly ExerciseItemGroup[] | undefined,
): Array<string | null> {
  return numberItems(items, groups).map((entry) =>
    entry === null ? null : entry.group === null ? String(entry.number) : `(${String(entry.group)})${circledNumber(entry.number)}`,
  )
}

function numberItems(
  items: ReadonlyArray<{ itemId: string; isContext?: boolean }>,
  groups: readonly ExerciseItemGroup[] | undefined,
): Array<{ group: number | null; number: number } | null> {
  const groupOf = new Map<string, number>()
  for (const [groupIdx, group] of (groups ?? []).entries()) {
    for (const itemId of group.itemIds) groupOf.set(itemId, groupIdx + 1)
  }
  const counters = new Map<number, number>()
  let ungrouped = 0
  return items.map((item) => {
    if (isExerciseFillContextItem(item)) return null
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

function GroupStimulus({ blockId, group, groupNumber }: { blockId: string; group: ExerciseItemGroup; groupNumber: number }): ReactNode {
  const host = useHost()
  const parts = group.prompt === undefined ? {} : bilingualText(host, group.prompt, translationKey.groupPrompt(blockId, group.groupId))
  const src = group.assetId ? host.resolveMediaUrl(group.assetId) : null
  if (!parts.source && !parts.translated && !group.assetId) return null
  return (
    <div data-group-stimulus={group.groupId} className="eb-group-stimulus flex flex-col gap-2 rounded-xl border p-3 sm:p-4">
      {group.assetId ? (
        src ? (
          <img
            src={src}
            alt={stripInlineEmphasis((host.showTranslation ? host.translations[translationKey.groupAlt(blockId, group.groupId)] : undefined) ?? group.alt) ?? host.t('ebook.exercise.groupPicture', { n: groupNumber })}
            className="mx-auto max-h-80 w-auto max-w-full rounded-lg object-contain"
          />
        ) : (
          <div className="eb-image-placeholder h-24 w-full rounded-lg" aria-hidden="true" />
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

export function ExerciseItemGroups({
  blockId,
  groups,
  itemIds,
  rows,
}: {
  blockId: string
  groups: readonly ExerciseItemGroup[]
  itemIds: readonly string[]
  rows: readonly ReactNode[]
}): ReactNode {
  const { coreKit } = useKit()
  const rowById = new Map(itemIds.map((itemId, idx) => [itemId, rows[idx]]))
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group, groupIdx) => {
        const numberId = `${blockId}-group-${String(groupIdx + 1)}`
        return (
          <div key={group.groupId} data-item-group={group.groupId} role="group" aria-labelledby={numberId} className="flex flex-col gap-3">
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
            const button = (
              <BookChoiceButton
                key={opt.optionId}
                compact
                disabled={disabled}
                selected={picked === opt.optionId}
                onClick={() => onPick(opt.optionId)}
              >
                {renderInlineEmphasis(opt.label)}
              </BookChoiceButton>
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
      {status && status !== 'unavailable_media' ? <BookGradeBadge status={status} label={host.t(`ebook.grade.${status}`)} /> : null}
    </span>
  )
}
