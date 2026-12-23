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
import type { FillInlineFlowOptions } from '../strategies/contracts.ts'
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
type FillItem = NonNullable<FillBlock['payload']['items']>[number]

function renderSingleBlankItem({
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
  promptParts: { source?: string; translated?: string }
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
  const longestSingleAccepted = (item.acceptedAnswers ?? []).reduce((max, ans) => Math.max(max, ans.trim().length), 0)
  const singleMinChars =
    !useEmUnits && longestSingleAccepted > 0 ? Math.max(7, Math.min(34, Math.round(longestSingleAccepted * 1.45) + 3)) : undefined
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
  } = session
  const pageMaterials = usePageMaterials()
  const items = exerciseBlockItems(block.payload)
  const groups = exerciseBlockGroups(block.payload)
  const fillItemNumbers = computeItemNumbers(items, groups)
  const fillItemLabels = computeItemLabels(items, groups)
  const hasNumberedFillItems = fillItemNumbers.some((num) => num !== null)
  const surface = block.payload.surface
  const appearance = block.appearance
  const preserveNewlines = Boolean(surface)
  const CustomFillItem = strategies.question.FillItem
  const CustomFillBody = strategies.question.FillBody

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
    const promptNode = hasPrompt ? (
      <div data-fill-item-prompt={item.itemId}>
        <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
      </div>
    ) : null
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
    const audioCueNode = item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null
    const allGiven = isContext ? false : isExerciseFillAllGivenItem(item)
    const allSegs = isContext ? [] : exerciseFillItemSegments(item)
    const hasSegmentLabel = allSegs.some((seg) => seg.kind !== 'text' && seg.label !== undefined)
    const resolvedNum = item.sourceLabel !== undefined ? sourceItemNumber(item, '') : (itemNumber ?? null)
    const hideNumber = hasSegmentLabel || (allGiven && item.sourceLabel === undefined)
    const numLabel = item.sourceLabel ?? fillItemLabels[idx] ?? (resolvedNum !== null ? String(resolvedNum) : String(idx + 1))
    const numberNode =
      !hideNumber && resolvedNum !== null ? (
        <span className="shrink-0">
          <coreKit.ItemNumber value={resolvedNum} sourceLabel={item.sourceLabel} />
        </span>
      ) : allGiven ? (
        <span className="eb-given-badge shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold">
          {host.t('ebook.exercise.givenLabel')}
        </span>
      ) : null
    const openSamplesNode = isContext ? null : <OpenBlankSamples segments={allSegs} isRevealed={isRevealed} host={host} />
    const hasSegmentsOrLines = item.segments !== undefined || item.lines !== undefined

    const renderInlineFlowLinesRange = (start: number, end?: number, opts?: FillInlineFlowOptions): ReactNode =>
      renderFillLines({
        lines: (item.lines ?? []).slice(start, end),
        isContext,
        inlineFlow: true,
        preserveNewlines,
        blockPrompt,
        itemNumber: isContext ? '' : numLabel,
        answersByItem,
        statusOf,
        isAnswerRevealed: isContext ? undefined : isAnswerRevealed,
        referenceAnswerOf: isContext ? undefined : referenceAnswerOf,
        spacingNoteOf: isContext ? undefined : spacingNoteOf,
        refOf,
        host: answerHost,
        lockedOf,
        describedBy,
        isPassageBox: opts?.passageStyle === true,
      })

    const renderInlineFlowBody = (opts?: FillInlineFlowOptions): ReactNode => {
      if (item.lines !== undefined) {
        return (
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
            {media}
            {audioCueNode}
            {renderInlineFlowLinesRange(0, undefined, opts)}
          </div>
        )
      }
      if (isContext) {
        return (
          <div className="eb-f-lines" data-solo={!item.speaker ? 'true' : undefined}>
            {media}
            {item.speaker ? <span className="eb-f-who">{renderInlineEmphasis(item.speaker)}</span> : null}
            <p className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}>
              {audioCueNode}
              {renderContextSegments(item.segments ?? [])}
            </p>
          </div>
        )
      }
      const passageStyle = opts?.passageStyle === true
      const subLineSegments = splitSegmentsByNewline(item.segments ?? [])
      const renderedSubLines = subLineSegments.map((subSegs) => {
        const subBlankCount = subSegs.filter((s) => s.kind !== 'text').length
        const inlineLineBlanks = opts?.inlineLineBlanks === true || passageStyle || subBlankCount >= 2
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
      return (
        <div data-solo={!item.speaker ? 'true' : undefined} className="eb-f-lines">
          {renderedSubLines.map((rendered, subIdx) => (
            <div key={`sub-${String(subIdx)}`} className="contents">
              {subIdx === 0 && item.speaker ? <span className="eb-f-who">{renderInlineEmphasis(item.speaker)}</span> : null}
              <p
                data-fill={rendered.hasLineBlank ? 'line' : undefined}
                data-passage-prose={passageStyle && !item.speaker ? 'true' : undefined}
                className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}
              >
                {subIdx === 0 ? audioCueNode : null}
                {rendered.content}
              </p>
            </div>
          ))}
          {allStatusNodes.length > 0 ? <div className="eb-f-status">{allStatusNodes}</div> : null}
        </div>
      )
    }

    const renderStandardBody = (): ReactNode => {
      if (item.lines !== undefined) {
        return (
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
            {media}
            {audioCueNode}
            {renderFillLines({
              lines: item.lines,
              isContext,
              preserveNewlines,
              blockPrompt,
              itemNumber: isContext ? '' : numLabel,
              answersByItem,
              statusOf,
              refOf,
              host: answerHost,
              lockedOf,
              describedBy,
            })}
          </div>
        )
      }
      if (isContext) {
        return (
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1.5">
            {media}
            {item.speaker ? (
              <strong className="eb-accent-ink shrink-0 text-base font-bold">
                {renderInlineEmphasis(item.speaker)}
                <span data-speaker-colon="">:</span>
              </strong>
            ) : null}
            {audioCueNode}
            {renderContextSegments(item.segments ?? [])}
          </div>
        )
      }
      return (
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-2">
          {media}
          {item.speaker ? (
            <strong className="eb-accent-ink shrink-0 text-base font-bold">
              {renderInlineEmphasis(item.speaker)}
              <span data-speaker-colon="">:</span>
            </strong>
          ) : null}
          {audioCueNode}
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
      )
    }

    const renderSingle = (opts?: { readonly useEmUnits?: boolean }): ReactNode =>
      renderSingleBlankItem({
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
        useEmUnits: opts?.useEmUnits === true,
        session,
      })

    if (CustomFillItem !== undefined) {
      return (
        <CustomFillItem
          key={item.itemId}
          appearance={appearance}
          index={idx}
          itemId={item.itemId}
          isContext={isContext}
          isAllGiven={allGiven}
          hasNumberedItems={hasNumberedFillItems}
          hasSegmentsOrLines={hasSegmentsOrLines}
          hasLines={item.lines !== undefined}
          lineCount={item.lines?.length ?? 0}
          sourceLabel={item.sourceLabel}
          hideNumber={hideNumber}
          number={numberNode}
          prompt={promptNode}
          hintHead={hintHead}
          media={media}
          audioCue={audioCueNode}
          openSamples={openSamplesNode}
          renderContextLines={() =>
            (item.lines ?? []).map((line) => ({ lineId: line.lineId, content: renderContextSegments(line.segments) }))
          }
          renderInlineFlowBody={renderInlineFlowBody}
          renderInlineFlowLineRange={renderInlineFlowLinesRange}
          renderStandardBody={renderStandardBody}
          renderSingleBlank={renderSingle}
        />
      )
    }

    if (isContext) {
      return (
        <div key={item.itemId} data-fill-context="true" className="flex items-baseline gap-2 text-base leading-relaxed text-[var(--eb-ink)]">
          {hasNumberedFillItems ? <span aria-hidden="true" data-fill-context-spacer="" className="inline-block min-w-7 shrink-0" /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {promptNode}
            {hintHead}
            {renderStandardBody()}
          </div>
        </div>
      )
    }

    if (hasSegmentsOrLines) {
      return (
        <div
          key={item.itemId}
          data-numbered-row={!hideNumber ? '' : undefined}
          data-given-item={allGiven ? 'true' : undefined}
          className="flex items-baseline gap-2 text-base leading-relaxed"
        >
          {numberNode}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {promptNode}
            {hintHead}
            {renderStandardBody()}
            {openSamplesNode}
          </div>
        </div>
      )
    }

    return renderSingle({ useEmUnits: false })
  })

  const wordBankNode =
    block.payload.wordBank && block.payload.wordBank.length > 0 ? <capabilities.WordBank words={block.payload.wordBank} /> : null
  const materialIds = block.payload.materialBlockIds ?? []
  const rowsNode =
    groups !== undefined ? (
      <ExerciseItemGroups
        blockId={block.blockId}
        appearance={appearance}
        groups={groups}
        itemIds={items.map((item) => item.itemId)}
        rows={sentenceRows}
      />
    ) : (
      sentenceRows
    )

  if (CustomFillBody !== undefined) {
    return (
      <CustomFillBody
        appearance={appearance}
        layout={block.payload.layout ?? 'sentences'}
        surface={surface}
        mediaSize={block.payload.mediaSize}
        hasGroups={groups !== undefined}
        wordBank={wordBankNode}
        materials={materialIds.map((id) => ({ id, kind: pageMaterials.get(id)?.kind }))}
        renderMaterials={(ids) => <ItemMaterials ids={ids} />}
        rows={rowsNode}
      />
    )
  }

  return (
    <div
      data-fill-layout={block.payload.layout ?? 'sentences'}
      data-fill-surface={surface}
      data-fill-appearance={appearance}
      data-media-size={block.payload.mediaSize}
      className={
        surface
          ? 'eb-fill-surface flex flex-col gap-3 rounded-xl border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-4'
          : 'flex flex-col gap-3'
      }
    >
      {wordBankNode}
      {materialIds.length > 0 ? <ItemMaterials ids={materialIds} /> : null}
      {rowsNode}
    </div>
  )
}
