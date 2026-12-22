import type { ReactNode } from 'react'

import {
  BOOK_VISUAL_LEGEND_FRAME,
  BookChoiceButton,
  BookGradeBadge,
  BookVisualLegend,
  renderInlineEmphasis,
  splitOptionBadge,
} from '../primitives/index.ts'
import type { EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { NumberedRow, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { sourceItemNumber } from './page-materials.tsx'

type MatchBlock = Extract<EbookExerciseBlock, { kind: 'exercise-match' }>

export function ExerciseMatchView({ block, session }: { block: MatchBlock; session: ExerciseSession }): ReactNode {
  const { host, coreKit, capabilities, domIdPrefix, answersByItem, statusOf, lockedOf, refOf, changeAnswer } = session
  const rightOptions = block.payload.rightOptions
  const optionById = new Map(rightOptions.map((opt) => [opt.optionId, opt]))
  const leftById = new Map(block.payload.leftItems.map((left) => [left.itemId, left]))

  const renderMatchRow = (
    left: (typeof block.payload.leftItems)[number],
    options: typeof rightOptions,
    number: number | string | null,
  ): ReactNode => {
    const hasVisualOptions = options.some((opt) => Boolean(opt.assetId || opt.flagCode))
    const labelColumn = hasVisualOptions ? 'sm:max-w-1/2 sm:shrink-0' : 'sm:w-1/3 sm:shrink-0'
    const answer = answersByItem[left.itemId]
    const selectedOpt = answer?.kind === 'match' ? answer.optionId : null
    const st = statusOf(left.itemId)
    const isLocked = lockedOf(left.itemId)
    const leftMedia = renderItemMedia(host, left, left.label, block.payload.mediaSize)
    const resolvedNumber = number === null ? (left.sourceLabel !== undefined ? sourceItemNumber(left, '') : null) : sourceItemNumber(left, number)
    const leftContent = (
      <>
        {leftMedia}
        <span className={left.labelHidden ? 'sr-only' : 'text-pretty text-sm font-medium'}>{renderInlineEmphasis(left.label)}</span>
        {left.audioCue ? <AudioTrigger cue={left.audioCue} /> : null}
        <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
      </>
    )
    return (
      <div
        key={left.itemId}
        data-match-row=""
        className="flex flex-col gap-2 border-b border-[var(--eb-paper-edge)]/60 pb-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
      >
        {resolvedNumber === null ? (
          <div className={`flex min-w-0 flex-wrap items-center gap-2 ${labelColumn}`}>{leftContent}</div>
        ) : (
          <NumberedRow number={<coreKit.ItemNumber value={resolvedNumber} />} className={`min-w-0 ${labelColumn}`}>
            {leftContent}
          </NumberedRow>
        )}
        {hasVisualOptions ? (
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
  return (
    <div data-media-size={block.payload.mediaSize} className="flex flex-col gap-4">
      {hasVisualOptions ? <BookVisualLegend options={rightOptions} resolveMediaUrl={host.resolveMediaUrl} /> : null}
      <div data-match-rows="" className={hasVisualOptions ? BOOK_VISUAL_LEGEND_FRAME : undefined}>
        <capabilities.MatchConnector>
          {block.payload.leftItems.map((left, idx) => renderMatchRow(left, rightOptions, idx + 1))}
        </capabilities.MatchConnector>
      </div>
    </div>
  )
}
