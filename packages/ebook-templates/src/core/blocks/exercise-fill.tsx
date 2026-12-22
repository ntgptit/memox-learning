import type { ReactNode } from 'react'

import { BookBlankInput, BookGradeBadge, BookItemHint, renderInlineEmphasis } from '../primitives/index.ts'
import { exerciseBlockGroups, exerciseBlockItems, isExerciseFillContextItem, type EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { ExerciseFillDialogue } from './exercise-fill-dialogue.tsx'
import { OpenBlankSamples, renderContextSegments, renderFillSegments } from './exercise-fill-segments.tsx'
import { computeItemLabels, computeItemNumbers, ExerciseItemGroups } from './exercise-groups.tsx'
import { BilingualPrompt, extractLeadingPunctuation, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'

type FillBlock = Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>

export function ExerciseFillView({ block, session }: { block: FillBlock; session: ExerciseSession }): ReactNode {
  const {
    host,
    answerHost,
    coreKit,
    capabilities,
    blockPrompt,
    answersByItem,
    statusOf,
    lockedOf,
    isRevealed,
    refOf,
    hintIdOf,
    itemPromptPartsOf,
    changeAnswer,
  } = session
  const items = exerciseBlockItems(block.payload)
  const groups = exerciseBlockGroups(block.payload)
  const fillItemNumbers = computeItemNumbers(items, groups)
  const fillItemLabels = computeItemLabels(items, groups)
  const hasNumberedFillItems = fillItemNumbers.some((num) => num !== null)

  if (block.payload.layout === 'dialogue') {
    return (
      <ExerciseFillDialogue
        block={block}
        items={items}
        fillItemNumbers={fillItemNumbers}
        fillItemLabels={fillItemLabels}
        session={session}
      />
    )
  }

  const sentenceRows = items.map((item, idx) => {
    const isContext = isExerciseFillContextItem(item)
    const itemNumber = fillItemNumbers[idx]
    const promptParts = itemPromptPartsOf(item.itemId, item.prompt)
    const hasPrompt = Boolean(promptParts.source || promptParts.translated)
    const itemMediaNode = renderItemMedia(
      host,
      item,
      item.speaker ?? (itemNumber !== null ? `#${fillItemLabels[idx] ?? ''}` : ''),
      block.payload.mediaSize,
    )
    const hintId = hintIdOf(item)
    const describedBy = isContext ? undefined : hintId
    const hintHead =
      hintId === undefined ? null : itemMediaNode === null ? (
        <BookItemHint id={hintId} text={item.hint} />
      ) : (
        <div data-fill-hint-head="" className="flex items-center gap-2">
          {itemMediaNode}
          <BookItemHint id={hintId} text={item.hint} />
        </div>
      )
    const media = hintHead === null ? itemMediaNode : null

    if (isContext) {
      return (
        <div key={item.itemId} data-fill-context="true" className="flex items-baseline gap-2 text-base leading-relaxed text-[var(--eb-ink)]">
          {hasNumberedFillItems ? <span aria-hidden="true" data-fill-context-spacer="" className="inline-block min-w-7 shrink-0" /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {hasPrompt ? (
              <div data-fill-item-prompt={item.itemId}>
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              </div>
            ) : null}
            {hintHead}
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1.5">
              {media}
              {item.speaker ? <strong className="eb-accent-ink shrink-0 text-base font-bold">{renderInlineEmphasis(item.speaker)}:</strong> : null}
              {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
              {renderContextSegments(item.segments ?? [])}
            </div>
          </div>
        </div>
      )
    }

    const num = itemNumber ?? idx + 1
    if (item.segments !== undefined) {
      return (
        <div key={item.itemId} data-numbered-row="" className="flex items-baseline gap-2 text-base leading-relaxed">
          <span className="shrink-0">
            <coreKit.ItemNumber value={num} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {hasPrompt ? (
              <div data-fill-item-prompt={item.itemId}>
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              </div>
            ) : null}
            {hintHead}
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-2">
              {media}
              {item.speaker ? <strong className="eb-accent-ink shrink-0 text-base font-bold">{renderInlineEmphasis(item.speaker)}:</strong> : null}
              {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
              {renderFillSegments({
                segments: item.segments,
                blockPrompt,
                itemNumber: fillItemLabels[idx] ?? String(num),
                answersByItem,
                statusOf,
                refOf,
                host: answerHost,
                lockedOf,
                describedBy,
              })}
            </div>
            <OpenBlankSamples segments={item.segments} isRevealed={isRevealed} host={host} />
          </div>
        </div>
      )
    }

    const answer = answersByItem[item.itemId]
    const val = answer?.kind === 'text' ? answer.value : ''
    const st = statusOf(item.itemId)
    const hasAfter = Boolean(item.promptAfter && item.promptAfter.trim().length > 0)
    const hasBefore = Boolean(item.promptBefore && item.promptBefore.trim().length > 0)

    if (!hasAfter && !hasBefore) {
      return (
        <div key={item.itemId} data-numbered-row="" data-grade-status={st} className="flex items-baseline gap-2">
          <span className="shrink-0">
            <coreKit.ItemNumber value={num} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {hasPrompt ? (
              <div data-fill-item-prompt={item.itemId}>
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              </div>
            ) : null}
            {hintHead}
            <div className="flex items-center gap-3">
              {media}
              {item.speaker ? <strong className="eb-accent-ink shrink-0 text-base font-bold">{renderInlineEmphasis(item.speaker)}:</strong> : null}
              <div className="min-w-0 flex-1 pr-3 sm:pr-7">
                <BookBlankInput
                  value={val}
                  ariaLabel={`${promptParts.source ?? promptParts.translated ?? blockPrompt ?? ''} #${fillItemLabels[idx] ?? String(num)}`.trim()}
                  describedBy={describedBy}
                  status={st}
                  disabled={lockedOf(item.itemId)}
                  fullWidth
                  onChange={(nextVal) => changeAnswer(refOf(item.itemId), { kind: 'text', value: nextVal })}
                />
              </div>
              {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
              <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
            </div>
          </div>
        </div>
      )
    }

    if (!hasAfter && hasBefore) {
      return (
        <div key={item.itemId} data-numbered-row="" data-grade-status={st} className="flex items-baseline gap-2">
          <span className="shrink-0">
            <coreKit.ItemNumber value={num} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {hasPrompt ? (
              <div data-fill-item-prompt={item.itemId}>
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-2">
                {itemMediaNode}
                {item.speaker ? <strong className="eb-accent-ink shrink-0 text-base font-bold">{renderInlineEmphasis(item.speaker)}:</strong> : null}
                <span className="text-pretty text-base">{renderInlineEmphasis(item.promptBefore ?? '')}</span>
                {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
              </div>
              <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
            </div>
            <BookItemHint id={hintId} text={item.hint} />
            <div className="pr-3 sm:pr-7">
              <BookBlankInput
                value={val}
                ariaLabel={`${item.promptBefore ?? blockPrompt ?? ''} #${fillItemLabels[idx] ?? String(num)}`.trim()}
                describedBy={describedBy}
                status={st}
                disabled={lockedOf(item.itemId)}
                fullWidth
                onChange={(nextVal) => changeAnswer(refOf(item.itemId), { kind: 'text', value: nextVal })}
              />
            </div>
          </div>
        </div>
      )
    }

    const { leading, rest } = extractLeadingPunctuation(item.promptAfter)
    return (
      <div key={item.itemId} data-numbered-row="" className="flex items-baseline gap-2">
        <span className="shrink-0">
          <coreKit.ItemNumber value={num} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {hasPrompt ? (
            <div data-fill-item-prompt={item.itemId}>
              <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
            </div>
          ) : null}
          {hintHead}
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-2">
            {media}
            {item.speaker ? <strong className="eb-accent-ink shrink-0 text-base font-bold">{renderInlineEmphasis(item.speaker)}:</strong> : null}
            <coreKit.AnswerLine
              before={item.promptBefore}
              after={rest || undefined}
              status={st}
              input={
                <span className="inline-flex items-baseline whitespace-nowrap">
                  <BookBlankInput
                    value={val}
                    ariaLabel={`${blockPrompt ?? ''} #${fillItemLabels[idx] ?? String(num)}`.trim()}
                    describedBy={describedBy}
                    status={st}
                    disabled={lockedOf(item.itemId)}
                    onChange={(nextVal) => changeAnswer(refOf(item.itemId), { kind: 'text', value: nextVal })}
                  />
                  {leading ? <span>{leading}</span> : null}
                </span>
              }
            />
            {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
            <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
          </div>
        </div>
      </div>
    )
  })

  return (
    <div data-fill-layout={block.payload.layout ?? 'sentences'} data-media-size={block.payload.mediaSize} className="flex flex-col gap-3">
      {block.payload.wordBank && block.payload.wordBank.length > 0 ? <capabilities.WordBank words={block.payload.wordBank} /> : null}
      {groups === undefined ? sentenceRows : <ExerciseItemGroups blockId={block.blockId} groups={groups} itemIds={items.map((item) => item.itemId)} rows={sentenceRows} />}
    </div>
  )
}
