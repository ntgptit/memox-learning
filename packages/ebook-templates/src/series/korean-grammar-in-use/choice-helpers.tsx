import { createContext, useContext, type ReactNode } from 'react'

import { useHost } from '../../core/kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { ChoiceOptionRenderProps } from '../../core/strategies/contracts.ts'
import { KgiuStructuredText, splitLeadingCircledBadge } from './fill-prompt-helpers.tsx'

export const KgiuChoiceGroupLabelContext = createContext<string | undefined>(undefined)

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'] as const
const HAS_CIRCLED_PREFIX_RE = /^\s*[①-⑩]/
const SINGLE_CIRCLED_OPTION_RE = /^\s*[①-⑩]\s*$/

export function KgiuChoiceList({
  groupProps,
  choiceLayout,
  allShort,
  optionLabels,
  children,
}: {
  groupProps: Record<string, unknown>
  choiceLayout?: 'stack' | 'row'
  optionCount?: number
  allShort?: boolean
  optionLabels?: readonly string[]
  children: ReactNode
}): ReactNode {
  const labelledById = useContext(KgiuChoiceGroupLabelContext)
  const resolvedGroupProps: Record<string, unknown> =
    'role' in groupProps
      ? groupProps
      : labelledById !== undefined
        ? { role: 'group', 'aria-labelledby': labelledById }
        : { role: 'group' }
  const allSingleCircled =
    optionLabels !== undefined &&
    optionLabels.length > 0 &&
    optionLabels.every((label) => SINGLE_CIRCLED_OPTION_RE.test(label))
  if (allSingleCircled) {
    return (
      <div
        {...resolvedGroupProps}
        data-choice-layout="kgiu-circled-row"
        className="kgiu-choice-circled-row flex flex-wrap items-center gap-2 sm:pl-6"
      >
        {children}
      </div>
    )
  }
  const hasMultilineOption = optionLabels?.some((label) => label.includes('\n')) === true
  const kgiuShortOptions =
    optionLabels !== undefined &&
    optionLabels.length > 0 &&
    optionLabels.every((label) => !label.includes('\n') && stripInlineEmphasis(label).trim().length <= 21)
  const twoCols = !hasMultilineOption && (choiceLayout === 'row' || allShort === true || kgiuShortOptions)
  return (
    <div
      {...resolvedGroupProps}
      data-choice-layout={twoCols ? 'kgiu-2col' : 'kgiu-1col'}
      className={twoCols ? 'grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 sm:pl-6' : 'flex flex-col gap-1 sm:pl-6'}
    >
      {children}
    </div>
  )
}

export function KgiuChoiceOption({
  optionId,
  optionIndex,
  rawLabel,
  label,
  selected,
  disabled,
  isCorrectRevealed,
  isWrongSelected,
  ariaLabel,
  onSelect,
}: ChoiceOptionRenderProps): ReactNode {
  const host = useHost()
  const isMultiline = rawLabel !== undefined && rawLabel.includes('\n')
  const split = isMultiline ? splitLeadingCircledBadge(rawLabel) : null
  const badgeText =
    split?.badge ??
    (optionIndex !== undefined &&
    optionIndex < CIRCLED_NUMS.length &&
    (rawLabel === undefined || !HAS_CIRCLED_PREFIX_RE.test(rawLabel))
      ? CIRCLED_NUMS[optionIndex]
      : null)

  const contentNode = isMultiline ? (
    <KgiuStructuredText text={split ? split.body : rawLabel} className="kgiu-choice-opt-multiline" />
  ) : (
    <span className="min-w-0 flex-1 text-pretty">{label}</span>
  )

  return (
    <button
      type="button"
      data-slot="row"
      data-choice-option={optionId}
      data-choice-multiline={isMultiline ? 'true' : undefined}
      data-choice-selected={selected ? 'true' : undefined}
      data-choice-correct-revealed={isCorrectRevealed ? 'true' : undefined}
      data-choice-wrong={isWrongSelected ? 'true' : undefined}
      aria-pressed={selected}
      aria-label={ariaLabel ? stripInlineEmphasis(ariaLabel) : undefined}
      disabled={disabled}
      onClick={onSelect}
      className="kgiu-choice-opt flex min-h-11 w-full cursor-pointer items-baseline gap-2 rounded-lg px-3 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default sm:min-h-10"
    >
      {badgeText !== null ? (
        <span aria-hidden="true" className="shrink-0 font-sans text-base font-semibold">
          {renderInlineEmphasis(badgeText)}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2 [.kgiu-choice-circled-row_&]:flex-row [.kgiu-choice-circled-row_&]:items-baseline [.kgiu-choice-circled-row_&]:gap-2">
        <span data-choice-option-text="" className="min-w-0 text-pretty sm:flex-1">{contentNode}</span>
        {isCorrectRevealed ? (
          <span data-revealed-correct="" className="shrink-0 font-sans text-xs font-bold text-[var(--eb-grade-correct-ink)]">
            ✓ {host.t('ebook.exercise.correctOptionMark')}
          </span>
        ) : null}
      </span>
    </button>
  )
}
