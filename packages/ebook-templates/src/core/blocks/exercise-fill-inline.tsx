import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookBlankInput, BookGradeBadge, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import type { EbookAnswerValue, EbookItemGradeStatus, ExerciseFillSegment } from '../schema/index.ts'
import { buildContextualAriaLabel, extractAttachedTail, splitSegmentsByNewline } from './exercise-fill-segments.tsx'
import { FillChoiceSegment } from './exercise-groups.tsx'

export { extractAttachedTail, splitSegmentsByNewline }

type FillSegments = readonly ExerciseFillSegment[]

export interface InlineFlowRenderResult {
  content: ReactNode
  statusNodes: ReactNode[]
  hasLineBlank: boolean
}

export function renderInlineFlowSegments({
  segments,
  blockPrompt,
  itemNumber,
  answersByItem,
  statusOf,
  isAnswerRevealed,
  referenceAnswerOf,
  spacingNoteOf,
  refOf,
  host,
  lockedOf,
  describedBy,
  inlineLineBlanks = false,
}: {
  segments: FillSegments
  blockPrompt: string | undefined
  itemNumber: string
  answersByItem: Record<string, EbookAnswerValue | undefined>
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  isAnswerRevealed?: (itemId: string) => boolean
  referenceAnswerOf?: (itemId: string) => string | undefined
  spacingNoteOf?: (itemId: string) => string | undefined
  refOf: (itemId: string) => { blockId: string; itemId: string; exerciseVersion: number }
  host: EbookRuntimeHost
  lockedOf: (itemId: string) => boolean
  describedBy?: string
  inlineLineBlanks?: boolean
}): InlineFlowRenderResult {
  const answerSegmentCount = segments.filter((segment) => segment.kind !== 'text' && segment.given !== true).length
  let answerOrdinal = 0
  let hasLineBlank = false
  const statusNodes: ReactNode[] = []

  const sentenceLabelBeforeTextIdx = new Map<number, string>()
  segments.forEach((seg, idx) => {
    if (seg.kind !== 'text' && seg.label !== undefined && seg.labelPlacement === 'sentence' && idx > 0 && segments[idx - 1]!.kind === 'text') {
      sentenceLabelBeforeTextIdx.set(idx - 1, seg.label)
    }
  })

  const content = segments.map((segment, segIdx) => {
    if (segment.kind === 'text') {
      const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
      const textToRender = prev !== undefined && prev.kind !== 'text' ? extractAttachedTail(segment.text).rest : segment.text
      const sentLabel = sentenceLabelBeforeTextIdx.get(segIdx)
      if (textToRender.length === 0 && sentLabel === undefined) return null
      return (
        <span key={`txt-${segIdx}`}>
          {sentLabel !== undefined ? (
            <span data-segment-label="sentence" className="eb-accent-ink mr-1 text-sm font-bold">
              {renderInlineEmphasis(sentLabel)}
            </span>
          ) : null}
          {textToRender.length > 0 ? renderInlineEmphasis(textToRender) : null}
        </span>
      )
    }

    const next = segments[segIdx + 1]
    const attachedTail = next?.kind === 'text' ? extractAttachedTail(next.text).tail : ''
    const labelMovedToSentence = segment.label !== undefined && segment.labelPlacement === 'sentence' && segIdx > 0 && segments[segIdx - 1]!.kind === 'text'
    const labelNode =
      segment.label !== undefined && !labelMovedToSentence ? (
        <span data-segment-label="" className="eb-accent-ink mr-0.5 text-sm font-bold">
          {renderInlineEmphasis(segment.label)}
        </span>
      ) : null
    const tailBudgetEm = Math.max(1.2, (attachedTail.length + (!labelMovedToSentence ? (segment.label?.length ?? 0) : 0)) * 0.9 + 0.6)
    const slotStyle = { '--eb-f-tail': `${String(tailBudgetEm)}em` } as React.CSSProperties

    if (segment.given === true) {
      const givenLabel = host.t('ebook.exercise.givenLabel')
      if (segment.kind === 'choice') {
        return (
          <span key={segment.choiceId} data-fill-choice={segment.choiceId} data-given="true" className="eb-f-glue">
            {labelNode}
            <span className="sr-only">{givenLabel}: </span>
            <span className="inline-flex items-baseline gap-1">
              {segment.options.map((opt) => {
                const isAnswer = opt.optionId === segment.correctOptionId
                return (
                  <span
                    key={opt.optionId}
                    data-given-selected={isAnswer ? 'true' : undefined}
                    className={
                      isAnswer
                        ? 'eb-given-choice-selected inline-flex items-center rounded-full border px-2 py-0.5 font-semibold'
                        : 'eb-muted-ink inline-flex items-center rounded-md px-1.5 py-0.5'
                    }
                  >
                    {renderInlineEmphasis(opt.label)}
                  </span>
                )
              })}
            </span>
            {attachedTail ? <span>{attachedTail}</span> : null}
          </span>
        )
      }
      const givenValue = segment.acceptedAnswers?.[0] ?? ''
      const givenSizeAttr = givenValue.length <= 24 ? segment.size : undefined
      if (segment.hint !== undefined && givenValue.length <= 24) {
        return (
          <span key={segment.blankId} data-given="true" className="eb-f-glue">
            {labelNode}
            <span className="eb-f-slot" style={slotStyle}>
              <span className="sr-only">{givenLabel}: </span>
              <span data-given-size={givenSizeAttr} className="eb-f-given eb-given-answer italic">{renderInlineEmphasis(givenValue)}</span>
              <span data-segment-hint="" className="eb-f-hint">
                {renderInlineEmphasis(segment.hint)}
              </span>
            </span>
            {attachedTail ? <span>{attachedTail}</span> : null}
          </span>
        )
      }
      const firstSpaceIdx = labelNode !== null ? givenValue.indexOf(' ') : -1
      const givenFirstWord = firstSpaceIdx > 0 ? givenValue.slice(0, firstSpaceIdx) : null
      const givenRestWords = firstSpaceIdx > 0 ? givenValue.slice(firstSpaceIdx) : null
      return (
        <span key={segment.blankId} data-given="true" className="inline">
          <span className="sr-only">{givenLabel}: </span>
          {labelNode !== null && givenFirstWord !== null ? (
            <>
              <span className="whitespace-nowrap">
                {labelNode}
                <span className="eb-f-given eb-given-answer italic">{renderInlineEmphasis(givenFirstWord)}</span>
              </span>
              <span className="eb-f-given eb-given-answer italic">{renderInlineEmphasis(givenRestWords!)}</span>
            </>
          ) : (
            <span className={labelNode !== null ? 'whitespace-nowrap' : undefined}>
              {labelNode}
              <span data-given-size={givenSizeAttr} className="eb-f-given eb-given-answer italic">{renderInlineEmphasis(givenValue)}</span>
            </span>
          )}
          {segment.hint !== undefined ? (
            <span data-segment-hint="" className="eb-f-hint ml-1 inline">
              {renderInlineEmphasis(segment.hint)}
            </span>
          ) : null}
          {attachedTail ? <span>{attachedTail}</span> : null}
        </span>
      )
    }

    answerOrdinal += 1
    const ariaLabel = buildContextualAriaLabel(segments, segIdx, segment, itemNumber, blockPrompt, answerOrdinal, answerSegmentCount)
    const segId = segment.kind === 'blank' ? segment.blankId : segment.choiceId
    const segHintId = segment.hint !== undefined ? `seg-hint-${segId}` : undefined
    const revealed = isAnswerRevealed?.(segId) === true
    const refAnswer = revealed ? referenceAnswerOf?.(segId) : undefined
    const ansId = refAnswer !== undefined ? `seg-ans-${segId}` : undefined
    const spacingNote = segment.kind === 'blank' ? spacingNoteOf?.(segment.blankId) : undefined
    const spacingId = spacingNote !== undefined ? `seg-space-${segId}` : undefined
    const segDescribedBy =
      [describedBy, segHintId, ansId, spacingId].filter((id): id is string => id !== undefined).join(' ') || undefined
    const badgePrefix = answerSegmentCount >= 2 && segment.label !== undefined ? `${stripInlineEmphasis(segment.label)} ` : ''

    if (segment.kind === 'choice') {
      const st = statusOf(segment.choiceId)
      if (st && st !== 'unavailable_media') {
        statusNodes.push(
          <span key={`st-${segment.choiceId}`} className="inline-flex items-center gap-1">
            {badgePrefix ? <span className="eb-accent-ink font-sans text-xs font-bold">{badgePrefix.trim()}</span> : null}
            <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} />
          </span>,
        )
      }
      return (
        <span key={segment.choiceId} className="eb-f-glue">
          {labelNode}
          <FillChoiceSegment
            choiceId={segment.choiceId}
            options={segment.options}
            answer={answersByItem[segment.choiceId]}
            status={st}
            hideInlineBadge
            correctOptionId={revealed ? segment.correctOptionId : undefined}
            disabled={lockedOf(segment.choiceId)}
            ariaLabel={ariaLabel}
            trailing={attachedTail}
            describedBy={segDescribedBy}
            onPick={(optionId) => host.onAnswerChange(refOf(segment.choiceId), { kind: 'choice', optionIds: [optionId] })}
            host={host}
          />
          {segment.hint !== undefined ? (
            <span id={segHintId} data-segment-hint="" className="eb-f-hint ml-1">
              {renderInlineEmphasis(segment.hint)}
            </span>
          ) : null}
        </span>
      )
    }

    const answer = answersByItem[segment.blankId]
    const val = answer?.kind === 'text' ? answer.value : ''
    const st = statusOf(segment.blankId)
    const blankSize = segment.size ?? 'm'
    const useFlexLine = blankSize === 'line' && !inlineLineBlanks
    if (useFlexLine) hasLineBlank = true

    if (st && st !== 'unavailable_media') {
      statusNodes.push(
        <span key={`st-${segment.blankId}`} className="inline-flex items-center gap-1">
          {badgePrefix ? <span className="eb-accent-ink font-sans text-xs font-bold">{badgePrefix.trim()}</span> : null}
          <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} />
        </span>,
      )
    }
    if (refAnswer !== undefined) {
      statusNodes.push(
        <span key={`ans-${segment.blankId}`} id={ansId} data-revealed-answer={segment.blankId} className="eb-revealed-answer">
          {badgePrefix}{host.t('ebook.exercise.answerPrefix')}: {renderInlineEmphasis(refAnswer)}
        </span>,
      )
    }
    if (spacingNote !== undefined) {
      statusNodes.push(
        <span key={`sp-${segment.blankId}`} id={spacingId} data-spacing-note={segment.blankId} className="eb-revealed-answer">
          {badgePrefix}{host.t('ebook.exercise.spacingNote')}: {renderInlineEmphasis(spacingNote)}
        </span>,
      )
    }

    const hasTrailingFlowAfterLine =
      useFlexLine &&
      ((next?.kind === 'text' && extractAttachedTail(next.text).rest.trim().length > 0) || segIdx + 2 < segments.length)

    const blankNode = (
      <span
        key={segment.blankId}
        data-grade-status={st}
        data-has-line={useFlexLine ? 'true' : undefined}
        className="eb-f-glue"
      >
        {labelNode}
        <span className="eb-f-slot" data-size={useFlexLine ? 'line' : blankSize} style={useFlexLine ? undefined : slotStyle}>
          <BookBlankInput
            value={val}
            ariaLabel={ariaLabel}
            describedBy={segDescribedBy}
            status={st}
            sizePreset={blankSize}
            useEmUnits
            inlineLineMode={inlineLineBlanks}
            disabled={lockedOf(segment.blankId)}
            onChange={(nextVal) => host.onAnswerChange(refOf(segment.blankId), { kind: 'text', value: nextVal })}
          />
          {segment.hint !== undefined ? (
            <span id={segHintId} data-segment-hint="" className="eb-f-hint">
              {renderInlineEmphasis(segment.hint)}
            </span>
          ) : null}
        </span>
        {attachedTail ? <span>{attachedTail}</span> : null}
      </span>
    )
    return hasTrailingFlowAfterLine ? (
      <span key={`${segment.blankId}-wrap`} className="contents">
        {blankNode}
        <span aria-hidden="true" className="eb-f-line-break" />
      </span>
    ) : (
      blankNode
    )
  })

  return { content, statusNodes, hasLineBlank }
}
