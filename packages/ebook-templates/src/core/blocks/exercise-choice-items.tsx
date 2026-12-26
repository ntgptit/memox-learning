import type { ReactNode } from 'react'

import type { BilingualParts } from '../explanation/lang-attrs.ts'
import { BookChoiceButton, BookGradeBadge, BookItemHint, renderInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookExerciseBlock, type EbookItemGradeStatus } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { BilingualPrompt, NumberedRow, type ExerciseSession } from './exercise-session.tsx'
import { ItemMaterials } from './page-materials.tsx'
import { explanationAttrs, resolveTranslation } from './translation-text.ts'

type ChoiceBlock = Extract<EbookExerciseBlock, { kind: 'exercise-choice' }>
type ChoiceItem = NonNullable<ChoiceBlock['payload']['items']>[number]
type ChoiceLine = NonNullable<ChoiceItem['lines']>[number]

export function ChoiceImagePlaceholder(): ReactNode {
  return (
    <div className="eb-image-placeholder flex size-full items-center justify-center rounded-lg">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
      </svg>
    </div>
  )
}

export function ChoiceLineText({ line, host }: { line: ChoiceLine; host: ExerciseSession['host'] }): ReactNode {
  const tr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
  return (
    <>
      <p {...explanationAttrs(host, translationKey.line(line.lineId))} className="text-pretty">{renderInlineEmphasis(line.text)}</p>
      {tr ? (
        <p lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
          {renderInlineEmphasis(tr)}
        </p>
      ) : null}
    </>
  )
}

export function ChoiceLinesStem({
  itemId,
  lines,
  host,
}: {
  itemId: string
  lines: readonly ChoiceLine[]
  host: ExerciseSession['host']
}): ReactNode {
  if (lines.length === 0) return null
  return (
    <div data-choice-lines={itemId} data-choice-dialogue-stem="" className="flex min-w-0 flex-col gap-1 text-base leading-relaxed">
      {lines.map((line) => {
        const tr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
        return (
          <div key={line.lineId} data-choice-line={line.lineId} className="flex flex-col gap-0.5">
            <p data-choice-line-source="" className="text-pretty">
              {line.speaker ? (
                <strong data-choice-line-speaker="" className="eb-accent-ink mr-2 font-bold">
                  {renderInlineEmphasis(line.speaker)}
                  <span data-speaker-colon="">:</span>
                </strong>
              ) : null}
              <span {...explanationAttrs(host, translationKey.line(line.lineId))} data-choice-line-text="">{renderInlineEmphasis(line.text)}</span>
            </p>
            {tr ? (
              <p lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                {renderInlineEmphasis(tr)}
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

export function GivenChoiceItem({
  blockId,
  item,
  itemMaterialIds,
  numberNode,
  givenBadge,
  itemMedia,
  promptParts,
  promptText,
  linesNode,
}: {
  blockId: string
  item: ChoiceItem
  itemMaterialIds?: readonly string[]
  numberNode: ReactNode
  givenBadge: ReactNode
  itemMedia: ReactNode
  promptParts: BilingualParts
  promptText?: string
  linesNode: ReactNode
}): ReactNode {
  const givenCorrectSet = new Set(item.correctOptionIds)
  return (
    <div
      data-given="true"
      className="flex flex-col gap-2 rounded-lg border border-[var(--eb-paper-edge)]/80 bg-[var(--eb-surface-soft)]/50 p-3"
    >
      {itemMaterialIds !== undefined && itemMaterialIds.length > 0 ? <ItemMaterials ids={itemMaterialIds} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        {numberNode}
        {givenBadge}
        {itemMedia}
        {promptText !== undefined ? <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" /> : null}
        {item.audioCue ? <AudioTrigger cue={item.audioCue} ownerBlockId={blockId} /> : null}
      </div>
      {linesNode}
      <div className="flex flex-wrap items-center gap-2">
        {item.options.map((opt) => {
          const isSelected = givenCorrectSet.has(opt.optionId)
          return (
            <span
              key={opt.optionId}
              data-given-option={opt.optionId}
              data-given-selected={isSelected ? 'true' : undefined}
              className={
                isSelected
                  ? 'eb-given-choice-selected inline-flex items-center rounded-md border px-2.5 py-1 text-sm font-semibold'
                  : 'inline-flex items-center rounded-md border border-[var(--eb-paper-edge)] px-2.5 py-1 text-sm opacity-75'
              }
            >
              {renderInlineEmphasis(opt.label)}
            </span>
          )
        })}
      </div>
      {item.correction !== undefined ? (
        <p data-choice-correction={item.itemId} className="eb-muted-ink text-pretty text-sm font-medium">
          {renderInlineEmphasis(item.correction)}
        </p>
      ) : null}
    </div>
  )
}

export function BinaryCompactChoiceItem({
  blockId,
  item,
  itemMaterialIds,
  numberNode,
  itemMedia,
  promptParts,
  linesNode,
  hintId,
  correctionNode,
  optionGroup,
  picked,
  status,
  isLocked,
  answerRevealed,
  host,
  onToggle,
}: {
  blockId: string
  item: ChoiceItem
  itemMaterialIds?: readonly string[]
  numberNode: ReactNode
  itemMedia: ReactNode
  promptParts: BilingualParts
  linesNode: ReactNode
  hintId?: string
  correctionNode: ReactNode
  optionGroup: Record<string, unknown>
  picked: ReadonlySet<string>
  status: EbookItemGradeStatus | undefined
  isLocked: boolean
  answerRevealed: boolean
  host: ExerciseSession['host']
  onToggle: (optionId: string) => void
}): ReactNode {
  return (
    <div
      data-choice-layout="binary-compact"
      className="flex flex-col gap-2 border-b border-[var(--eb-paper-edge)]/60 pb-3 last:border-b-0"
    >
      {itemMaterialIds !== undefined && itemMaterialIds.length > 0 ? <ItemMaterials ids={itemMaterialIds} /> : null}
      <NumberedRow number={numberNode} className="min-w-0">
        <div data-choice-body="" className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div data-choice-stem="" className="flex min-w-0 flex-col gap-1">
            <div data-item-line="" className="flex min-w-0 flex-wrap items-center gap-2">
              {itemMedia}
              <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              {item.audioCue ? <AudioTrigger cue={item.audioCue} ownerBlockId={blockId} /> : null}
              <BookGradeBadge status={status} label={status ? host.t(`ebook.grade.${status}`) : undefined} />
            </div>
            {linesNode}
            <BookItemHint id={hintId} text={item.hint} />
            {correctionNode}
          </div>
          <div {...optionGroup} className="flex shrink-0 items-center gap-2">
            {item.options.map((opt) => (
              <BookChoiceButton
                key={opt.optionId}
                compact
                disabled={isLocked}
                selected={picked.has(opt.optionId)}
                correctMark={answerRevealed && item.correctOptionIds?.includes(opt.optionId) ? host.t('ebook.exercise.correctOptionMark') : undefined}
                onClick={() => onToggle(opt.optionId)}
              >
                {renderInlineEmphasis(opt.label)}
              </BookChoiceButton>
            ))}
          </div>
        </div>
      </NumberedRow>
    </div>
  )
}
