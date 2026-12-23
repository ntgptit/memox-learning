import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookBlankInput, BookGradeBadge, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import type { EbookAnswerValue, EbookItemGradeStatus, ExerciseFillSegment } from '../schema/index.ts'
import { FillChoiceSegment } from './exercise-groups.tsx'
import { extractLeadingPunctuation } from './exercise-session.tsx'

type FillSegments = readonly ExerciseFillSegment[]

const ATTACHED_TAIL_RE = /^(\S{1,8})/

export function extractAttachedTail(text: string | undefined): { tail: string; rest: string } {
  if (!text) return { tail: '', rest: '' }
  if (/^\s/.test(text)) return { tail: '', rest: text }
  const match = ATTACHED_TAIL_RE.exec(text)
  if (match && match[1]) {
    return { tail: match[1], rest: text.slice(match[1].length) }
  }
  const punct = extractLeadingPunctuation(text)
  return { tail: punct.leading, rest: punct.rest }
}

function buildContextualAriaLabel(
  segments: FillSegments,
  segIdx: number,
  segment: Extract<ExerciseFillSegment, { kind: 'blank' | 'choice' }>,
  itemNumber: string,
  blockPrompt: string | undefined,
  answerOrdinal: number,
  answerSegmentCount: number,
): string {
  if (segment.label !== undefined) {
    return stripInlineEmphasis(segment.label)
  }
  const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
  const beforeSnippet = prev?.kind === 'text' ? stripInlineEmphasis(prev.text).trim().slice(-28).trim() : ''
  const next = segments[segIdx + 1]
  const afterSnippet = next?.kind === 'text' ? stripInlineEmphasis(next.text).trim().slice(0, 18).trim() : ''
  const context = [beforeSnippet, afterSnippet].filter(Boolean).join(' … ')
  const prefix = itemNumber
    ? `${itemNumber}${answerSegmentCount > 1 ? `.${String(answerOrdinal)}` : ''}`
    : `#${String(answerOrdinal)}`
  if (context.length > 0) return `${prefix} ${context}`.trim()
  return `${blockPrompt ?? ''} ${prefix}`.trim()
}

export function splitSegmentsByNewline(segments: FillSegments): FillSegments[] {
  const hasNewline = segments.some((seg) => seg.kind === 'text' && seg.text.includes('\n'))
  if (!hasNewline) return [segments]
  const out: ExerciseFillSegment[][] = [[]]
  for (const seg of segments) {
    if (seg.kind !== 'text' || !seg.text.includes('\n')) {
      out[out.length - 1]!.push(seg)
      continue
    }
    const parts = seg.text.split('\n')
    parts.forEach((part, idx) => {
      if (idx > 0) out.push([])
      if (part.length > 0) out[out.length - 1]!.push({ kind: 'text', text: part })
    })
  }
  return out.filter((line) => line.length > 0)
}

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

  const content = segments.map((segment, segIdx) => {
    if (segment.kind === 'text') {
      const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
      const textToRender = prev !== undefined && prev.kind !== 'text' ? extractAttachedTail(segment.text).rest : segment.text
      if (textToRender.length === 0) return null
      return <span key={`txt-${segIdx}`}>{renderInlineEmphasis(textToRender)}</span>
    }

    const next = segments[segIdx + 1]
    const attachedTail = next?.kind === 'text' ? extractAttachedTail(next.text).tail : ''
    const labelNode =
      segment.label !== undefined ? (
        <span data-segment-label="" className="eb-accent-ink mr-0.5 text-sm font-bold">
          {renderInlineEmphasis(segment.label)}
        </span>
      ) : null
    const tailBudgetEm = Math.max(1.2, (attachedTail.length + (segment.label?.length ?? 0)) * 0.9 + 0.6)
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
      if (segment.hint !== undefined && givenValue.length <= 24) {
        return (
          <span key={segment.blankId} data-given="true" className="eb-f-glue">
            {labelNode}
            <span className="eb-f-slot" style={slotStyle}>
              <span className="sr-only">{givenLabel}: </span>
              <span className="eb-f-given eb-given-answer px-1 italic">{renderInlineEmphasis(givenValue)}</span>
              <span data-segment-hint="" className="eb-f-hint">
                {renderInlineEmphasis(segment.hint)}
              </span>
            </span>
            {attachedTail ? <span>{attachedTail}</span> : null}
          </span>
        )
      }
      return (
        <span key={segment.blankId} data-given="true" className="inline">
          {labelNode}
          <span className="sr-only">{givenLabel}: </span>
          <span className="eb-f-given eb-given-answer italic">{renderInlineEmphasis(givenValue)}</span>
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

    if (segment.kind === 'choice') {
      const st = statusOf(segment.choiceId)
      if (st && st !== 'unavailable_media') {
        statusNodes.push(
          <BookGradeBadge key={`st-${segment.choiceId}`} status={st} label={host.t(`ebook.grade.${st}`)} />,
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
        <BookGradeBadge key={`st-${segment.blankId}`} status={st} label={host.t(`ebook.grade.${st}`)} />,
      )
    }
    if (refAnswer !== undefined) {
      statusNodes.push(
        <span key={`ans-${segment.blankId}`} id={ansId} data-revealed-answer={segment.blankId} className="eb-revealed-answer">
          {host.t('ebook.exercise.answerPrefix')}: {renderInlineEmphasis(refAnswer)}
        </span>,
      )
    }
    if (spacingNote !== undefined) {
      statusNodes.push(
        <span key={`sp-${segment.blankId}`} id={spacingId} data-spacing-note={segment.blankId} className="eb-revealed-answer">
          {host.t('ebook.exercise.spacingNote')}: {renderInlineEmphasis(spacingNote)}
        </span>,
      )
    }

    return (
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
  })

  return { content, statusNodes, hasLineBlank }
}
