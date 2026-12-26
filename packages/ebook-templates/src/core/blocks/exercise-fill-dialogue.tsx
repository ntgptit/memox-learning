import type { ReactNode } from 'react'

import { BookBlankInput, BookGradeBadge, BookItemHint, renderInlineEmphasis } from '../primitives/index.ts'
import {
  exerciseFillItemSegments,
  isExerciseFillAllGivenItem,
  isExerciseFillContextItem,
  type EbookExerciseBlock,
} from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { OpenBlankSamples, renderContextSegments, renderFillLines, renderFillSegments } from './exercise-fill-segments.tsx'
import { BilingualPrompt, extractLeadingPunctuation, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { fillSentenceTranslation } from './exercise-translations.ts'
import { FillSentenceTranslation } from './fill-sentence.tsx'
import { ItemMaterials } from './page-materials.tsx'

type FillBlock = Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>
type FillItem = NonNullable<FillBlock['payload']['items']>[number]

export function ExerciseFillDialogue({
  block,
  items,
  fillItemNumbers,
  fillItemLabels,
  session,
}: {
  block: FillBlock
  items: readonly FillItem[]
  fillItemNumbers: readonly (string | number | null)[]
  fillItemLabels: readonly (string | null)[]
  session: ExerciseSession
}): ReactNode {
  const {
    host,
    answerHost,
    coreKit,
    capabilities,
    blockPrompt,
    answersByItem,
    statusOf,
    isAnswerRevealed,
    referenceAnswerOf,
    spacingNoteOf,
    lockedOf,
    isRevealed,
    refOf,
    hintIdOf,
    itemPromptPartsOf,
    changeAnswer,
  } = session

  const hasSpeakers = items.some((item) => Boolean(item.speaker))
  const rows = items.map((item, idx) => {
    const isContext = isExerciseFillContextItem(item)
    const allGiven = isExerciseFillAllGivenItem(item)
    const allSegs = exerciseFillItemSegments(item)
    const itemNumber = fillItemNumbers[idx]
    const promptParts = itemPromptPartsOf(item.itemId, item.prompt)
    const hasPrompt = Boolean(promptParts.source || promptParts.translated)
    const hintId = hintIdOf(item)
    const describedBy = isContext || allGiven ? undefined : hintId
    const sentenceTr = <FillSentenceTranslation text={fillSentenceTranslation(host, item, lockedOf)} host={host} />
    const hint = <BookItemHint id={hintId} text={item.hint} />
    const media = renderItemMedia(
      session,
      item,
      item.speaker ?? item.sourceLabel ?? (itemNumber !== null ? `#${fillItemLabels[idx] ?? ''}` : ''),
      block.payload.mediaSize,
    )
    const content = isContext
      ? item.lines !== undefined
        ? renderFillLines({
            lines: item.lines,
            isContext: true,
            blockPrompt,
            itemNumber: fillItemLabels[idx] ?? String(idx + 1),
            answersByItem,
            statusOf,
            refOf,
            host: answerHost,
            lockedOf,
            describedBy,
          })
        : renderContextSegments(item.segments ?? [])
      : item.lines !== undefined
        ? renderFillLines({
            lines: item.lines,
            isContext: false,
            blockPrompt,
            itemNumber: fillItemLabels[idx] ?? String(idx + 1),
            answersByItem,
            statusOf,
            isAnswerRevealed,
            referenceAnswerOf,
            spacingNoteOf,
            refOf,
            host: answerHost,
            lockedOf,
            describedBy,
          })
        : item.segments !== undefined
        ? renderFillSegments({
            segments: item.segments,
            blockPrompt,
            itemNumber: fillItemLabels[idx] ?? String(idx + 1),
            answersByItem,
            statusOf,
            isAnswerRevealed,
            referenceAnswerOf,
            spacingNoteOf,
            refOf,
            host: answerHost,
            lockedOf,
            describedBy,
          })
        : (() => {
            const answer = answersByItem[item.itemId]
            const val = answer?.kind === 'text' ? answer.value : ''
            const st = statusOf(item.itemId)
            const refAnswer = isAnswerRevealed(item.itemId) ? referenceAnswerOf(item.itemId) : undefined
            const { leading, rest } = extractLeadingPunctuation(item.promptAfter)
            const num = itemNumber ?? idx + 1
            return (
              <>
                {item.promptBefore ? <span>{renderInlineEmphasis(item.promptBefore)}</span> : null}
                <span data-grade-status={st} className="inline-flex flex-wrap items-baseline gap-1.5">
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
                  <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
                </span>
                {rest ? <span>{renderInlineEmphasis(rest)}</span> : null}
                {refAnswer !== undefined ? (
                  <span data-revealed-answer={item.itemId} className="eb-revealed-answer">
                    {host.t('ebook.exercise.answerPrefix')}: {renderInlineEmphasis(refAnswer)}
                  </span>
                ) : null}
              </>
            )
          })()

    if (hasSpeakers) {
      return (
        <div
          key={item.itemId}
          data-fill-context={isContext ? 'true' : undefined}
          data-given={allGiven ? 'true' : undefined}
          className="contents"
        >
          <div className="flex items-center gap-1.5">
            {media}
            {item.speaker ? <strong className="eb-accent-ink font-bold">{renderInlineEmphasis(item.speaker)}</strong> : null}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            {hasPrompt ? (
              <div data-fill-item-prompt={item.itemId}>
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              </div>
            ) : null}
            {hint}
            <div className={`flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-1.5 ${isContext ? 'text-[var(--eb-ink)]' : ''}`}>
              {content}
              {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
            </div>
            {sentenceTr}
            {isContext || allGiven ? null : <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />}
          </div>
        </div>
      )
    }

    return (
      <div
        key={item.itemId}
        data-fill-context={isContext ? 'true' : undefined}
        data-given={allGiven ? 'true' : undefined}
        className="flex flex-col gap-1 text-base leading-relaxed"
      >
        {hasPrompt ? (
          <div data-fill-item-prompt={item.itemId}>
            <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
          </div>
        ) : null}
        {hint}
        <div data-item-line="" className={`flex flex-wrap items-baseline gap-x-1.5 gap-y-1.5 ${isContext ? 'text-[var(--eb-ink)]' : ''}`}>
          {item.sourceLabel ? <coreKit.ItemNumber value={item.sourceLabel} /> : null}
          {media}
          {content}
          {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
        </div>
        {sentenceTr}
        {isContext || allGiven ? null : <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />}
      </div>
    )
  })

  return (
    <div
      data-fill-layout="dialogue"
      data-fill-surface={block.payload.surface}
      data-media-size={block.payload.mediaSize}
      className="flex flex-col gap-3"
    >
      {block.payload.wordBank && block.payload.wordBank.length > 0 ? <capabilities.WordBank words={block.payload.wordBank} /> : null}
      {block.payload.materialBlockIds && block.payload.materialBlockIds.length > 0 ? (
        <ItemMaterials ids={block.payload.materialBlockIds} />
      ) : null}
      <coreKit.ExampleFrame>
        {hasSpeakers ? (
          <div data-fill-dialogue-grid="" className="grid grid-cols-[minmax(2.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 text-base leading-relaxed">
            {rows}
          </div>
        ) : (
          rows
        )}
      </coreKit.ExampleFrame>
    </div>
  )
}
