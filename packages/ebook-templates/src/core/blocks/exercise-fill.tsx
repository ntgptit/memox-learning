import type { ReactNode } from 'react'

import { BookBlankInput, BookGradeBadge, BookItemHint, renderInlineEmphasis } from '../primitives/index.ts'
import {
  exerciseBlockGroups,
  exerciseBlockItems,
  exerciseFillItemSegments,
  isExerciseFillAllGivenItem,
  isExerciseFillContextItem,
  type EbookExerciseBlock,
} from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { ExerciseFillDialogue } from './exercise-fill-dialogue.tsx'
import {
  OpenBlankSamples,
  renderContextSegments,
  renderFillLines,
  renderFillSegments,
  renderInlineFlowSegments,
  splitSegmentsByNewline,
} from './exercise-fill-segments.tsx'
import { computeItemLabels, computeItemNumbers, ExerciseItemGroups } from './exercise-groups.tsx'
import { BilingualPrompt, extractLeadingPunctuation, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { ItemMaterials, sourceItemNumber, usePageMaterials } from './page-materials.tsx'

type FillBlock = Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>

export function ExerciseFillView({ block, session }: { block: FillBlock; session: ExerciseSession }): ReactNode {
  const {
    host,
    answerHost,
    coreKit,
    capabilities,
    strategies,
    blockPrompt,
    answersByItem,
    statusOf,
    lockedOf,
    isRevealed,
    isAnswerRevealed,
    referenceAnswerOf,
    spacingNoteOf,
    refOf,
    hintIdOf,
    itemPromptPartsOf,
    changeAnswer,
  } = session
  const pageMaterials = usePageMaterials()
  const items = exerciseBlockItems(block.payload)
  const groups = exerciseBlockGroups(block.payload)
  const fillItemNumbers = computeItemNumbers(items, groups)
  const fillItemLabels = computeItemLabels(items, groups)
  const hasNumberedFillItems = fillItemNumbers.some((num) => num !== null)
  const inlineFlow = strategies.question.inlineFlowFill === true
  const surface = block.payload.surface
  const appearance = block.appearance
  const isSpeechBubble = inlineFlow && (appearance === 'speech-bubble' || appearance === 'speech-bubble-arrow')
  const hasSpeechArrow = appearance === 'speech-bubble-arrow'
  const isPassageBox = inlineFlow && appearance === 'passage-box'
  const isColumns2 = inlineFlow && appearance === 'columns-2'
  const isColumns3 = inlineFlow && appearance === 'columns-3'
  const preserveNewlines = Boolean(surface)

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
      const isBubbleColHeader = isSpeechBubble && idx === 0 && item.lines !== undefined && item.lines.length >= 2
      if (isBubbleColHeader && item.lines) {
        return (
          <div
            key={item.itemId}
            data-fill-context="true"
            data-speech-bubble-header="true"
            className="kgiu-speech-col-header grid grid-cols-1 gap-2 rounded-lg px-4 py-2 text-center text-sm font-semibold sm:grid-cols-2"
          >
            {item.lines.map((line) => (
              <div key={line.lineId}>{renderContextSegments(line.segments)}</div>
            ))}
          </div>
        )
      }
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
            {item.lines !== undefined ? (
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                {media}
                {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                {renderFillLines({
                  lines: item.lines,
                  isContext: true,
                  inlineFlow,
                  preserveNewlines,
                  blockPrompt,
                  itemNumber: '',
                  answersByItem,
                  statusOf,
                  refOf,
                  host: answerHost,
                  lockedOf,
                })}
              </div>
            ) : inlineFlow ? (
              <div className="eb-f-lines" data-solo={!item.speaker ? 'true' : undefined}>
                {media}
                {item.speaker ? <span className="eb-f-who">{renderInlineEmphasis(item.speaker)}</span> : null}
                <p className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}>
                  {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                  {renderContextSegments(item.segments ?? [])}
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1.5">
                {media}
                {item.speaker ? (
                  <strong className="eb-accent-ink shrink-0 text-base font-bold">
                    {renderInlineEmphasis(item.speaker)}
                    <span data-speaker-colon="">:</span>
                  </strong>
                ) : null}
                {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                {renderContextSegments(item.segments ?? [])}
              </div>
            )}
          </div>
        </div>
      )
    }

    const allGiven = isExerciseFillAllGivenItem(item)
    const allSegs = exerciseFillItemSegments(item)
    const hasSegmentLabel = allSegs.some((seg) => seg.kind !== 'text' && seg.label !== undefined)
    const resolvedNum =
      item.sourceLabel !== undefined
        ? sourceItemNumber(item, '')
        : itemNumber ?? null
    const hideNumber = hasSegmentLabel || (allGiven && item.sourceLabel === undefined)
    const numLabel = item.sourceLabel ?? fillItemLabels[idx] ?? (resolvedNum !== null ? String(resolvedNum) : String(idx + 1))

    if (item.segments !== undefined || item.lines !== undefined) {
      if (inlineFlow) {
        const isBogiGiven = allGiven && item.sourceLabel?.trim() === '보기'
        const numberCell = !hideNumber && resolvedNum !== null ? (
          <span className="shrink-0">
            <coreKit.ItemNumber value={resolvedNum} sourceLabel={item.sourceLabel} />
          </span>
        ) : allGiven ? (
          <span className="eb-given-badge shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold">
            {host.t('ebook.exercise.givenLabel')}
          </span>
        ) : null

        const renderBody = () => {
          if (item.lines !== undefined) {
            if (isSpeechBubble && media) {
              const lastIdx = item.lines.length - 1
              const leadLines = item.lines.slice(0, lastIdx)
              const bubbleLines = item.lines.slice(lastIdx)
              return (
                <div data-speech-bubble-row="" className="kgiu-speech-row flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
                  <div className="kgiu-speech-media flex min-w-0 flex-col gap-2 sm:w-[30%] sm:shrink-0">
                    {media}
                    {leadLines.length > 0
                      ? renderFillLines({
                          lines: leadLines,
                          isContext: false,
                          inlineFlow: true,
                          preserveNewlines,
                          blockPrompt,
                          itemNumber: numLabel,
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
                      : null}
                  </div>
                  {hasSpeechArrow ? (
                    <span aria-hidden="true" className="kgiu-speech-arrow hidden shrink-0 text-lg font-bold sm:inline">
                      →
                    </span>
                  ) : null}
                  <div data-speech-bubble-box="" className="kgiu-speech-bubble min-w-0 flex-1">
                    {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                    {renderFillLines({
                      lines: bubbleLines,
                      isContext: false,
                      inlineFlow: true,
                      preserveNewlines,
                      blockPrompt,
                      itemNumber: numLabel,
                      answersByItem,
                      statusOf,
                      isAnswerRevealed,
                      referenceAnswerOf,
                      spacingNoteOf,
                      refOf,
                      host: answerHost,
                      lockedOf,
                      describedBy,
                    })}
                  </div>
                </div>
              )
            }
            return (
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                {media}
                {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                {renderFillLines({
                  lines: item.lines,
                  isContext: false,
                  inlineFlow: true,
                  preserveNewlines,
                  blockPrompt,
                  itemNumber: numLabel,
                  answersByItem,
                  statusOf,
                  isAnswerRevealed,
                  referenceAnswerOf,
                  spacingNoteOf,
                  refOf,
                  host: answerHost,
                  lockedOf,
                  describedBy,
                  isPassageBox,
                })}
              </div>
            )
          }

          const subLineSegments = splitSegmentsByNewline(item.segments ?? [])
          const renderedSubLines = subLineSegments.map((subSegs) => {
            const subBlankCount = subSegs.filter((s) => s.kind !== 'text').length
            const inlineLineBlanks = isPassageBox || subBlankCount >= 2
            return renderInlineFlowSegments({
              segments: subSegs,
              blockPrompt,
              itemNumber: numLabel,
              answersByItem,
              statusOf,
              isAnswerRevealed,
              referenceAnswerOf,
              spacingNoteOf,
              refOf,
              host: answerHost,
              lockedOf,
              describedBy,
              inlineLineBlanks,
            })
          })
          const allStatusNodes = renderedSubLines.flatMap((r) => r.statusNodes)
          const segmentBox = (
            <div data-solo={!item.speaker ? 'true' : undefined} className="eb-f-lines">
              {renderedSubLines.map((rendered, subIdx) => (
                <div key={`sub-${String(subIdx)}`} className="contents">
                  {subIdx === 0 && item.speaker ? <span className="eb-f-who">{renderInlineEmphasis(item.speaker)}</span> : null}
                  <p
                    data-fill={rendered.hasLineBlank ? 'line' : undefined}
                    data-passage-prose={isPassageBox && !item.speaker ? 'true' : undefined}
                    className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}
                  >
                    {subIdx === 0 && item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                    {rendered.content}
                  </p>
                </div>
              ))}
              {allStatusNodes.length > 0 ? <div className="eb-f-status">{allStatusNodes}</div> : null}
            </div>
          )
          if (isSpeechBubble && media) {
            return (
              <div data-speech-bubble-row="" className="kgiu-speech-row flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
                <div className="kgiu-speech-media sm:w-[30%] sm:shrink-0">{media}</div>
                {hasSpeechArrow ? (
                  <span aria-hidden="true" className="kgiu-speech-arrow hidden shrink-0 text-lg font-bold sm:inline">
                    →
                  </span>
                ) : null}
                <div data-speech-bubble-box="" className="kgiu-speech-bubble min-w-0 flex-1">
                  {segmentBox}
                </div>
              </div>
            )
          }
          if (media && isColumns3) {
            return (
              <div className="kgiu-pic-card-body flex min-w-0 flex-col items-center gap-2">
                <div className="w-full">{media}</div>
                <div className="w-full text-center">{segmentBox}</div>
              </div>
            )
          }
          if (media) {
            return (
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                {media}
                {segmentBox}
              </div>
            )
          }
          return segmentBox
        }

        if (isBogiGiven && isColumns3) {
          return (
            <div
              key={item.itemId}
              data-given-item="true"
              data-bogi-item="true"
              data-has-media={media !== null ? 'true' : undefined}
              className="eb-f-item text-base leading-relaxed"
            >
              <span className="kgiu-bogi-pill shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
                보기
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {hasPrompt ? (
                  <div data-fill-item-prompt={item.itemId}>
                    <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
                  </div>
                ) : null}
                {hintHead}
                {renderBody()}
                <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />
              </div>
            </div>
          )
        }

        if (isBogiGiven) {
          return (
            <div
              key={item.itemId}
              data-given-item="true"
              data-bogi-item="true"
              className={`kgiu-bogi-box flex flex-wrap items-baseline gap-3 rounded-lg border border-dotted px-4 py-3 text-base leading-relaxed${
                isColumns2 ? ' sm:col-span-2' : ''
              }`}
            >
              <span className="kgiu-bogi-pill shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
                보기
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {hasPrompt ? (
                  <div data-fill-item-prompt={item.itemId}>
                    <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
                  </div>
                ) : null}
                {hintHead}
                {renderBody()}
                <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />
              </div>
            </div>
          )
        }

        return (
          <div
            key={item.itemId}
            data-numbered-row={!hideNumber ? '' : undefined}
            data-given-item={allGiven ? 'true' : undefined}
            data-no-num={numberCell === null ? 'true' : undefined}
            data-has-media={media !== null ? 'true' : undefined}
            className="eb-f-item text-base leading-relaxed"
          >
            {numberCell}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {hasPrompt ? (
                <div data-fill-item-prompt={item.itemId}>
                  <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
                </div>
              ) : null}
              {hintHead}
              {renderBody()}
              <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />
            </div>
          </div>
        )
      }

      return (
        <div
          key={item.itemId}
          data-numbered-row={!hideNumber ? '' : undefined}
          data-given-item={allGiven ? 'true' : undefined}
          className="flex items-baseline gap-2 text-base leading-relaxed"
        >
          {!hideNumber && resolvedNum !== null ? (
            <span className="shrink-0">
              <coreKit.ItemNumber value={resolvedNum} sourceLabel={item.sourceLabel} />
            </span>
          ) : allGiven ? (
            <span className="eb-given-badge shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold">
              {host.t('ebook.exercise.givenLabel')}
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {hasPrompt ? (
              <div data-fill-item-prompt={item.itemId}>
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
              </div>
            ) : null}
            {hintHead}
            {item.lines !== undefined ? (
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                {media}
                {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                {renderFillLines({
                  lines: item.lines,
                  isContext: false,
                  blockPrompt,
                  itemNumber: numLabel,
                  answersByItem,
                  statusOf,
                  refOf,
                  host: answerHost,
                  lockedOf,
                  describedBy,
                })}
              </div>
            ) : (
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-2">
                {media}
                {item.speaker ? (
                  <strong className="eb-accent-ink shrink-0 text-base font-bold">
                    {renderInlineEmphasis(item.speaker)}
                    <span data-speaker-colon="">:</span>
                  </strong>
                ) : null}
                {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                {renderFillSegments({
                  segments: item.segments ?? [],
                  blockPrompt,
                  itemNumber: numLabel,
                  answersByItem,
                  statusOf,
                  spacingNoteOf,
                  refOf,
                  host: answerHost,
                  lockedOf,
                  describedBy,
                })}
              </div>
            )}
            <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />
          </div>
        </div>
      )
    }

    const num = resolvedNum ?? idx + 1
    const longestSingleAccepted = (item.acceptedAnswers ?? []).reduce((max, ans) => Math.max(max, ans.trim().length), 0)
    const singleMinChars =
      !inlineFlow && longestSingleAccepted > 0 ? Math.max(7, Math.min(34, Math.round(longestSingleAccepted * 1.45) + 3)) : undefined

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
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {hasPrompt ? (
            <div data-fill-item-prompt={item.itemId}>
              <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
            </div>
          ) : null}
          {hintHead}
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-2">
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
                  <BookBlankInput
                    value={val}
                    ariaLabel={`${blockPrompt ?? ''} #${fillItemLabels[idx] ?? String(num)}`.trim()}
                    describedBy={singleDescribedBy}
                    status={st}
                    minChars={singleMinChars}
                    useEmUnits={inlineFlow}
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
        </div>
      </div>
    )
  })

  const isPictureRight = appearance === 'picture-right' && block.payload.materialBlockIds && block.payload.materialBlockIds.length > 0
  const rightPicIds: string[] = []
  const leftMatIds: string[] = []
  if (isPictureRight) {
    for (const id of block.payload.materialBlockIds ?? []) {
      const mat = pageMaterials.get(id)
      if (mat && (mat.kind === 'illustration' || mat.kind === 'labeled-diagram')) {
        rightPicIds.push(id)
      } else {
        leftMatIds.push(id)
      }
    }
  }
  const rowsBody =
    groups !== undefined ? (
      <ExerciseItemGroups
        blockId={block.blockId}
        appearance={appearance}
        groups={groups}
        itemIds={items.map((item) => item.itemId)}
        rows={sentenceRows}
      />
    ) : isColumns3 ? (
      <div data-fill-grid="columns-3" className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {sentenceRows}
      </div>
    ) : isColumns2 ? (
      <div data-fill-grid="columns-2" className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {sentenceRows}
      </div>
    ) : (
      sentenceRows
    )

  const wrappedRowsBody = isPassageBox ? (
    <div
      data-passage-box="true"
      className="kgiu-passage-box flex flex-col gap-3 border border-[var(--eb-field-edge)] bg-transparent p-4 sm:p-6"
    >
      {rowsBody}
    </div>
  ) : (
    rowsBody
  )

  return (
    <div
      data-fill-layout={block.payload.layout ?? 'sentences'}
      data-fill-surface={surface}
      data-fill-appearance={appearance}
      data-media-size={block.payload.mediaSize}
      data-picture-right={isPictureRight && rightPicIds.length > 0 ? 'true' : undefined}
      className={
        surface
          ? 'eb-fill-surface flex flex-col gap-3 rounded-xl border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-4'
          : 'flex flex-col gap-3'
      }
    >
      {isPictureRight && rightPicIds.length > 0 ? (
        <div className="kgiu-pic-right-layout flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="kgiu-pic-right-media order-first mx-auto w-3/5 shrink-0 sm:order-last sm:mx-0 sm:w-1/3">
            <ItemMaterials ids={rightPicIds} />
          </div>
          <div className="kgiu-pic-right-body flex min-w-0 flex-1 flex-col gap-3 sm:w-2/3">
            {block.payload.wordBank && block.payload.wordBank.length > 0 ? (
              <capabilities.WordBank words={block.payload.wordBank} />
            ) : null}
            {leftMatIds.length > 0 ? <ItemMaterials ids={leftMatIds} /> : null}
            {wrappedRowsBody}
          </div>
        </div>
      ) : (
        <>
          {block.payload.wordBank && block.payload.wordBank.length > 0 ? <capabilities.WordBank words={block.payload.wordBank} /> : null}
          {block.payload.materialBlockIds && block.payload.materialBlockIds.length > 0 ? (
            <ItemMaterials ids={block.payload.materialBlockIds} />
          ) : null}
          {wrappedRowsBody}
        </>
      )}
    </div>
  )
}
