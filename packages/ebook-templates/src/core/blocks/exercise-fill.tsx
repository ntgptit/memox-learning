import type { ReactNode } from 'react'

import { BookItemHint } from '../primitives/index.ts'
import {
  exerciseBlockGroups,
  exerciseBlockItems,
  exerciseFillItemSegments,
  isExerciseFillAllGivenItem,
  isExerciseFillContextItem,
  type EbookExerciseBlock,
} from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { createFillBodyBuilders } from './exercise-fill-bodies.tsx'
import { ExerciseFillDialogue } from './exercise-fill-dialogue.tsx'
import { OpenBlankSamples, renderContextSegments } from './exercise-fill-segments.tsx'
import { renderSingleBlankItem } from './exercise-fill-single.tsx'
import { fillLineTranslation } from './exercise-translations.ts'
import { computeItemLabels, computeItemNumbers, ExerciseItemGroups } from './exercise-groups.tsx'
import { splitBubbleLines, withPictureBubbles } from './picture-bubbles.tsx'
import { BilingualPrompt, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { ItemMaterials, sourceItemNumber, usePageMaterials } from './page-materials.tsx'

type FillBlock = Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>

export function ExerciseFillView({ block, session }: { block: FillBlock; session: ExerciseSession }): ReactNode {
  const { host, coreKit, capabilities, strategies, isRevealed, hintIdOf, itemPromptPartsOf } = session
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
    const hintId = hintIdOf(item)
    const describedBy = isContext ? undefined : hintId
    const resolvedNum = item.sourceLabel !== undefined ? sourceItemNumber(item, '') : (itemNumber ?? null)
    const numLabel = item.sourceLabel ?? fillItemLabels[idx] ?? (resolvedNum !== null ? String(resolvedNum) : String(idx + 1))
    const bodyContext = { isContext, preserveNewlines, numLabel, describedBy, session }
    const { bubbles, rest: sentenceLines } = splitBubbleLines(item.lines)
    const sentenceItem = bubbles.length === 0 ? item : { ...item, lines: [...sentenceLines] }
    const { renderBubbleLine } = createFillBodyBuilders({ ...bodyContext, item, media: null, audioCueNode: null })
    const itemMediaNode = withPictureBubbles(
      renderItemMedia(
        session,
        item,
        item.speaker ?? (itemNumber !== null ? `#${fillItemLabels[idx] ?? ''}` : ''),
        block.payload.mediaSize,
      ),
      bubbles.map((line) => ({ lineId: line.lineId, kind: line.bubble, speaker: line.speaker, content: renderBubbleLine(line) })),
      item.pictureNames,
    )
    const itemHintNode = hintId !== undefined ? <BookItemHint id={hintId} text={item.hint} /> : null
    const hintHead =
      itemHintNode === null ? null : itemMediaNode === null ? (
        itemHintNode
      ) : (
        <div data-fill-hint-head="" className="flex items-center gap-2">
          {itemMediaNode}
          {itemHintNode}
        </div>
      )
    const media = hintHead === null ? itemMediaNode : null
    const audioCueNode = item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null
    const allGiven = isContext ? false : isExerciseFillAllGivenItem(item)
    const allSegs = isContext ? [] : exerciseFillItemSegments(item)
    const hasSegmentLabel = allSegs.some((seg) => seg.kind !== 'text' && seg.label !== undefined)
    const hideNumber = hasSegmentLabel || (allGiven && item.sourceLabel === undefined)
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

    const { renderInlineFlowLinesRange, renderInlineFlowBody, renderStandardBody } = createFillBodyBuilders({ ...bodyContext, item: sentenceItem, media, audioCueNode })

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
          promptPlacement={block.payload.promptPlacement}
          index={idx}
          itemId={item.itemId}
          isContext={isContext}
          isAllGiven={allGiven}
          hasNumberedItems={hasNumberedFillItems}
          hasSegmentsOrLines={hasSegmentsOrLines}
          hasLines={item.lines !== undefined}
          mediaPlacement={block.payload.mediaPlacement}
          lineCount={sentenceLines.length}
          leadLineCount={Math.max(0, sentenceLines.findIndex((line) => line.segments.some((segment) => segment.kind !== 'text')))}
          sourceLabel={item.sourceLabel}
          hideNumber={hideNumber}
          number={numberNode}
          prompt={promptNode}
          promptParts={promptParts}
          hintHead={hintHead}
          itemMedia={itemMediaNode}
          itemHint={itemHintNode}
          media={media}
          audioCue={audioCueNode}
          openSamples={openSamplesNode}
          renderContextLines={() =>
            sentenceLines.map((line) => ({ lineId: line.lineId, content: renderContextSegments(line.segments), translated: fillLineTranslation(host, line) }))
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
          <div data-row-body="" className="flex min-w-0 flex-1 flex-col gap-1">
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
        mediaSize={block.payload.mediaSize}
        groups={groups}
        itemIds={items.map((item) => item.itemId)}
        rows={sentenceRows}
      />
    ) : (
      sentenceRows
    )

  if (CustomFillBody !== undefined) {
    const rowEntries = items.map((item, idx) => {
      const isCtx = isExerciseFillContextItem(item)
      const kind: 'context' | 'given' | 'question' = isCtx
        ? 'context'
        : isExerciseFillAllGivenItem(item)
          ? 'given'
          : 'question'
      return {
        itemId: item.itemId,
        kind,
        text: item.lines ? ('lines' as const) : item.segments ? ('passage' as const) : undefined,
        sourceLabel: item.sourceLabel,
        node: sentenceRows[idx],
      }
    })
    return (
      <CustomFillBody
        appearance={appearance}
        layout={block.payload.layout ?? 'sentences'}
        columns={block.payload.columns}
        promptPlacement={block.payload.promptPlacement}
        surface={surface}
        mediaSize={block.payload.mediaSize}
        hasGroups={groups !== undefined}
        wordBank={wordBankNode}
        materials={materialIds.map((id) => ({ id, kind: pageMaterials.get(id)?.kind }))}
        renderMaterials={(ids) => <ItemMaterials ids={ids} />}
        rowEntries={rowEntries}
        rows={rowsNode}
      />
    )
  }

  return (
    <div
      data-fill-layout={block.payload.layout ?? 'sentences'}
      data-fill-columns={block.payload.columns}
      data-prompt-placement={block.payload.promptPlacement}
      data-fill-surface={surface}
      data-fill-appearance={appearance}
      data-media-size={block.payload.mediaSize}
      className="flex flex-col gap-3"
    >
      {wordBankNode}
      {materialIds.length > 0 ? <ItemMaterials ids={materialIds} /> : null}
      {rowsNode}
    </div>
  )
}
