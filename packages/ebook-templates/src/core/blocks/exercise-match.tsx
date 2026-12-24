import type { ReactNode } from 'react'

import {
  BOOK_VISUAL_LEGEND_FRAME,
  BookChoiceButton,
  BookGradeBadge,
  BookVisualLegend,
  renderInlineEmphasis,
  splitOptionBadge,
} from '../primitives/index.ts'
import { translationKey, type EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { NumberedRow, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { sourceItemNumber } from './page-materials.tsx'
import { resolveTranslation } from './translation-text.ts'

type MatchBlock = Extract<EbookExerciseBlock, { kind: 'exercise-match' }>

export function ExerciseMatchView({ block, session }: { block: MatchBlock; session: ExerciseSession }): ReactNode {
  const { host, coreKit, capabilities, domIdPrefix, answersByItem, statusOf, lockedOf, isAnswerRevealed, refOf, changeAnswer } = session
  const rightOptions = block.payload.rightOptions
  const optionById = new Map(rightOptions.map((opt) => [opt.optionId, opt]))
  const leftById = new Map(block.payload.leftItems.map((left) => [left.itemId, left]))
  /** A label that several rows repeat ("Listening", "Picture") names what the row points at, so its translation only counts the rows. */
  const labelTranslation = (left: (typeof block.payload.leftItems)[number]): string | undefined =>
    left.labelHidden || block.payload.leftItems.some((other) => other !== left && other.label === left.label)
      ? undefined
      : resolveTranslation(host, translationKey.item(left.itemId), left.label)

  const renderMatchRow = (
    left: (typeof block.payload.leftItems)[number],
    options: typeof rightOptions,
    number: number | string | null,
  ): ReactNode => {
    const isGiven = left.given === true
    const hasVisualOptions = options.some((opt) => Boolean(opt.assetId || opt.flagCode))
    const labelColumn = hasVisualOptions ? 'sm:max-w-1/2 sm:shrink-0' : 'sm:w-1/3 sm:shrink-0'
    const answer = answersByItem[left.itemId]
    const selectedOpt = answer?.kind === 'match' ? answer.optionId : null
    const givenPairedOptionIds = isGiven
      ? new Set(block.payload.pairs.filter((pair) => pair.itemId === left.itemId).map((pair) => pair.optionId))
      : null
    const st = isGiven ? undefined : statusOf(left.itemId)
    const isLocked = isGiven || lockedOf(left.itemId)
    const revealed = !isGiven && isAnswerRevealed(left.itemId)
    const correctMarkOf = (optionId: string) =>
      revealed && block.payload.pairs.some((pair) => pair.itemId === left.itemId && pair.optionId === optionId)
        ? host.t('ebook.exercise.correctOptionMark')
        : undefined
    const leftMedia = renderItemMedia(session, left, left.label, block.payload.mediaSize)
    const resolvedNumber =
      number === null
        ? left.sourceLabel !== undefined
          ? sourceItemNumber(left, '')
          : null
        : sourceItemNumber(left, number)
    const label = <span className={left.labelHidden ? 'sr-only' : 'text-pretty text-sm font-medium'}>{renderInlineEmphasis(left.label)}</span>
    const translated = labelTranslation(left)
    const leftContent = (
      <>
        {isGiven ? (
          <span data-given-badge="" className="eb-given-badge inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold">
            {host.t('ebook.exercise.givenLabel')}
          </span>
        ) : null}
        {leftMedia}
        {translated === undefined ? (
          label
        ) : (
          <div className="flex min-w-0 flex-col gap-0.5">
            {label}
            <span lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
              {renderInlineEmphasis(translated)}
            </span>
          </div>
        )}
        {left.audioCue ? <AudioTrigger cue={left.audioCue} /> : null}
        <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
      </>
    )
    return (
      <div
        key={left.itemId}
        data-match-row=""
        data-given={isGiven ? 'true' : undefined}
        className="flex flex-col gap-2 border-b border-[var(--eb-paper-edge)]/60 pb-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
      >
        {resolvedNumber === null ? (
          <div className={`flex min-w-0 flex-wrap items-center gap-2 ${labelColumn}`}>{leftContent}</div>
        ) : (
          <NumberedRow number={<coreKit.ItemNumber value={resolvedNumber} />} className={`min-w-0 ${labelColumn}`}>
            {leftContent}
          </NumberedRow>
        )}
        {isGiven ? (
          <div className="flex flex-wrap items-center gap-2 sm:min-w-0 sm:flex-1">
            {options.map((opt, optIdx) => {
              const isSelected = givenPairedOptionIds?.has(opt.optionId) ?? false
              const display = hasVisualOptions ? splitOptionBadge(opt.label, optIdx).badge : renderInlineEmphasis(opt.label)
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
                  {display}
                </span>
              )
            })}
          </div>
        ) : hasVisualOptions ? (
          <div className="grid grid-cols-3 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
            {options.map((opt, optIdx) => {
              const { badge, caption } = splitOptionBadge(opt.label, optIdx)
              return (
                <BookChoiceButton
                  key={opt.optionId}
                  compact
                  disabled={isLocked}
                  selected={selectedOpt === opt.optionId}
                  ariaLabel={caption ? `${badge} ${caption}` : badge}
                  correctMark={correctMarkOf(opt.optionId)}
                  onClick={() => {
                    if (isLocked) return
                    changeAnswer(refOf(left.itemId), { kind: 'match', optionId: opt.optionId })
                  }}
                >
                  {badge}
                </BookChoiceButton>
              )
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:flex sm:min-w-0 sm:flex-1 sm:flex-wrap">
            {options.map((opt) => (
              <BookChoiceButton
                key={opt.optionId}
                disabled={isLocked}
                selected={selectedOpt === opt.optionId}
                correctMark={correctMarkOf(opt.optionId)}
                onClick={() => {
                  if (isLocked) return
                  changeAnswer(refOf(left.itemId), { kind: 'match', optionId: opt.optionId })
                }}
              >
                {renderInlineEmphasis(opt.label)}
              </BookChoiceButton>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (block.payload.groups !== undefined) {
    return (
      <div data-media-size={block.payload.mediaSize} className="flex flex-col gap-6">
        {block.payload.groups.map((group, groupIdx) => {
          const groupOptions = group.optionIds.flatMap((id) => {
            const opt = optionById.get(id)
            return opt === undefined ? [] : [opt]
          })
          const groupItems = group.itemIds.flatMap((id) => {
            const left = leftById.get(id)
            return left === undefined ? [] : [left]
          })
          const groupHasVisual = groupOptions.some((opt) => Boolean(opt.assetId || opt.flagCode))
          const numberId = `${domIdPrefix}-group-${String(groupIdx + 1)}`
          return (
            <div key={group.itemIds.join('|')} data-match-group="" role="group" aria-labelledby={numberId} className="flex flex-col gap-3">
              <span id={numberId} data-match-group-number="" className="self-start">
                <coreKit.ItemNumber value={groupIdx + 1} />
              </span>
              {groupHasVisual ? <BookVisualLegend options={groupOptions} resolveMediaUrl={host.resolveMediaUrl} /> : null}
              <div data-match-rows="" className={groupHasVisual ? BOOK_VISUAL_LEGEND_FRAME : undefined}>
                <capabilities.MatchConnector>{groupItems.map((left) => renderMatchRow(left, groupOptions, null))}</capabilities.MatchConnector>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const hasVisualOptions = rightOptions.some((opt) => Boolean(opt.assetId || opt.flagCode))
  const matchNumbers: Array<number | null> = []
  let nextMatchNumber = 0
  for (const left of block.payload.leftItems) {
    if (left.given === true) {
      matchNumbers.push(null)
    } else {
      nextMatchNumber += 1
      matchNumbers.push(nextMatchNumber)
    }
  }
  return (
    <div data-media-size={block.payload.mediaSize} className="flex flex-col gap-4">
      {hasVisualOptions ? <BookVisualLegend options={rightOptions} resolveMediaUrl={host.resolveMediaUrl} /> : null}
      <div data-match-rows="" className={hasVisualOptions ? BOOK_VISUAL_LEGEND_FRAME : undefined}>
        <capabilities.MatchConnector>
          {block.payload.leftItems.map((left, idx) => renderMatchRow(left, rightOptions, matchNumbers[idx] ?? null))}
        </capabilities.MatchConnector>
      </div>
    </div>
  )
}
