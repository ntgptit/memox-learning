import type { ReactNode } from 'react'

import type { BilingualParts } from '../explanation/lang-attrs.ts'
import { BookBlankInput, BookGradeBadge, BookItemHint, renderInlineEmphasis } from '../primitives/index.ts'
import type { EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { BilingualPrompt, extractLeadingPunctuation, type ExerciseSession } from './exercise-session.tsx'
import { fillSentenceTranslation } from './exercise-translations.ts'
import { FillSentenceTranslation } from './fill-sentence.tsx'
import { AnswerBlankInput } from './fill-text.tsx'

type FillBlock = Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>
type FillItem = NonNullable<FillBlock['payload']['items']>[number]

export function renderSingleBlankItem({
  item,
  idx,
  resolvedNum,
  fillItemLabels,
  promptParts,
  hasPrompt,
  itemMediaNode,
  media,
  hintId,
  hintHead,
  describedBy,
  useEmUnits,
  session,
}: {
  item: FillItem
  idx: number
  resolvedNum: string | number | null
  fillItemLabels: readonly (string | null)[]
  promptParts: BilingualParts
  hasPrompt: boolean
  itemMediaNode: ReactNode
  media: ReactNode
  hintId: string | undefined
  hintHead: ReactNode
  describedBy: string | undefined
  useEmUnits: boolean
  session: ExerciseSession
}): ReactNode {
  const {
    host,
    coreKit,
    blockPrompt,
    answersByItem,
    statusOf,
    lockedOf,
    isAnswerRevealed,
    referenceAnswerOf,
    spacingNoteOf,
    refOf,
    changeAnswer,
  } = session
  const num = resolvedNum ?? idx + 1
  const answer = answersByItem[item.itemId]
  const val = answer?.kind === 'text' ? answer.value : ''
  const st = statusOf(item.itemId)
  const singleRevealed = isAnswerRevealed(item.itemId)
  const singleRefAnswer = singleRevealed ? referenceAnswerOf(item.itemId) : undefined
  const singleAnsId = singleRefAnswer !== undefined ? `seg-ans-${item.itemId}` : undefined
  const singleSpacingNote = spacingNoteOf(item.itemId)
  const singleSpacingId = singleSpacingNote !== undefined ? `seg-space-${item.itemId}` : undefined
  const singleDescribedBy =
    [describedBy, singleAnsId, singleSpacingId].filter((id): id is string => id !== undefined).join(' ') || undefined
  const hasAfter = Boolean(item.promptAfter && item.promptAfter.trim().length > 0)
  const hasBefore = Boolean(item.promptBefore && item.promptBefore.trim().length > 0)

  const feedbackNodes = (
    <>
      <FillSentenceTranslation text={fillSentenceTranslation(host, item, lockedOf)} host={host} />
      {singleRefAnswer !== undefined ? (
        <p id={singleAnsId} data-revealed-answer={item.itemId} className="eb-revealed-answer">
          {host.t('ebook.exercise.answerPrefix')}: {renderInlineEmphasis(singleRefAnswer)}
        </p>
      ) : null}
      {singleSpacingNote !== undefined ? (
        <p id={singleSpacingId} data-spacing-note={item.itemId} className="eb-revealed-answer">
          {host.t('ebook.exercise.spacingNote')}: {renderInlineEmphasis(singleSpacingNote)}
        </p>
      ) : null}
    </>
  )

  if (!hasAfter && !hasBefore) {
    return (
      <div key={item.itemId} data-numbered-row="" data-grade-status={st} className="flex items-baseline gap-2">
        <span className="shrink-0">
          <coreKit.ItemNumber value={num} />
        </span>
        <div data-row-body="" className="flex min-w-0 flex-1 flex-col gap-1.5">
          {hasPrompt ? (
            <div data-fill-item-prompt={item.itemId}>
              <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
            </div>
          ) : null}
          {hintHead}
          <div data-item-line="" className="flex items-center gap-3">
            {media}
            {item.speaker ? (
              <strong className="eb-accent-ink shrink-0 text-base font-bold">
                {renderInlineEmphasis(item.speaker)}
                <span data-speaker-colon="">:</span>
              </strong>
            ) : null}
            <div className="min-w-0 flex-1 pr-3 sm:pr-7">
              <BookBlankInput
                value={val}
                ariaLabel={`${promptParts.source ?? promptParts.translated ?? blockPrompt ?? ''} #${fillItemLabels[idx] ?? String(num)}`.trim()}
                describedBy={singleDescribedBy}
                status={st}
                disabled={lockedOf(item.itemId)}
                fullWidth
                onChange={(nextVal) => changeAnswer(refOf(item.itemId), { kind: 'text', value: nextVal })}
              />
            </div>
            {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
            <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
          </div>
          {feedbackNodes}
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
        <div data-row-body="" className="flex min-w-0 flex-1 flex-col gap-1.5">
          {hasPrompt ? (
            <div data-fill-item-prompt={item.itemId}>
              <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
            </div>
          ) : null}
          <div data-item-line="" className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-2">
              {itemMediaNode}
              {item.speaker ? (
                <strong className="eb-accent-ink shrink-0 text-base font-bold">
                  {renderInlineEmphasis(item.speaker)}
                  <span data-speaker-colon="">:</span>
                </strong>
              ) : null}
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
              describedBy={singleDescribedBy}
              status={st}
              disabled={lockedOf(item.itemId)}
              fullWidth
              onChange={(nextVal) => changeAnswer(refOf(item.itemId), { kind: 'text', value: nextVal })}
            />
          </div>
          {feedbackNodes}
        </div>
      </div>
    )
  }

  const { leading, rest } = extractLeadingPunctuation(item.promptAfter)
  return (
    <div key={item.itemId} data-numbered-row="" className="flex items-baseline gap-2">
      <span className="shrink-0">
        <coreKit.ItemNumber value={num} sourceLabel={item.sourceLabel} />
      </span>
      <div data-row-body="" className="flex min-w-0 flex-1 flex-col gap-1">
        {hasPrompt ? (
          <div data-fill-item-prompt={item.itemId}>
            <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
          </div>
        ) : null}
        {hintHead}
        <div data-item-line="" className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-2">
          {media}
          {item.speaker ? (
            <strong className="eb-accent-ink shrink-0 text-base font-bold">
              {renderInlineEmphasis(item.speaker)}
              <span data-speaker-colon="">:</span>
            </strong>
          ) : null}
          <coreKit.AnswerLine
            before={item.promptBefore}
            after={rest || undefined}
            status={st}
            input={
              <span className="inline-flex max-w-full items-baseline whitespace-nowrap">
                <AnswerBlankInput
                  value={val}
                  ariaLabel={`${blockPrompt ?? ''} #${fillItemLabels[idx] ?? String(num)}`.trim()}
                  describedBy={singleDescribedBy}
                  status={st}
                  acceptedAnswers={useEmUnits ? undefined : item.acceptedAnswers}
                  useEmUnits={useEmUnits}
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
        {feedbackNodes}
      </div>
    </div>
  )
}
