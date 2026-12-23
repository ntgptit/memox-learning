import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookGradeBadge, BookRevealDisclosure, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import type { EbookAnswerValue, EbookItemGradeStatus, ExerciseFillSegment } from '../schema/index.ts'
import { renderInlineFlowSegments, type InlineFlowRenderResult } from './exercise-fill-inline.tsx'
import { renderFillLines } from './exercise-fill-lines.tsx'
import { FillChoiceSegment } from './exercise-groups.tsx'
import { extractLeadingPunctuation } from './exercise-session.tsx'
import { AnswerBlankInput, FillText } from './fill-text.tsx'

export { renderFillLines, renderInlineFlowSegments, type InlineFlowRenderResult }

type FillSegments = readonly ExerciseFillSegment[]

export function OpenBlankSamples({
  segments,
  isRevealed,
  host,
}: {
  segments: readonly ExerciseFillSegment[] | undefined
  isRevealed: (blankId: string) => boolean
  host: EbookRuntimeHost
}): ReactNode {
  const samples = (segments ?? []).flatMap((segment) =>
    segment.kind === 'blank' && segment.given !== true && segment.open === true && segment.sampleAnswer !== undefined && isRevealed(segment.blankId)
      ? [{ blankId: segment.blankId, sampleAnswer: segment.sampleAnswer }]
      : [],
  )
  if (samples.length === 0) return null
  return (
    <div data-open-blank-samples="" className="flex flex-col gap-1.5">
      {samples.map((sample) => (
        <BookRevealDisclosure
          key={sample.blankId}
          itemId={sample.blankId}
          sampleAnswer={sample.sampleAnswer}
          showLabel={host.t('ebook.drill.showSample')}
          hideLabel={host.t('ebook.drill.hideSample')}
        />
      ))}
    </div>
  )
}

export function renderContextSegments(segments: FillSegments): ReactNode {
  return segments.map((segment, segIdx) => {
    if (segment.kind !== 'text' || segment.text.length === 0) return null
    return <span key={`ctx-${segIdx}`}>{renderInlineEmphasis(segment.text)}</span>
  })
}

export function renderFillSegments({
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
}): ReactNode {
  const answerSegmentCount = segments.filter((segment) => segment.kind !== 'text' && segment.given !== true).length
  let answerOrdinal = 0
  return segments.map((segment, segIdx) => {
    if (segment.kind === 'text') {
      const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
      const textToRender = prev !== undefined && prev.kind !== 'text' ? extractLeadingPunctuation(segment.text).rest : segment.text
      if (textToRender.length === 0) return null
      return <FillText key={`txt-${segIdx}`} text={textToRender} />
    }

    const next = segments[segIdx + 1]
    const leadingPunct = next?.kind === 'text' ? extractLeadingPunctuation(next.text).leading : ''
    const labelNode =
      segment.label !== undefined ? (
        <span data-segment-label="" className="eb-accent-ink mr-1 text-sm font-bold">
          {renderInlineEmphasis(segment.label)}
        </span>
      ) : null

    if (segment.given === true) {
      const givenLabel = host.t('ebook.exercise.givenLabel')
      if (segment.kind === 'choice') {
        return (
          <span key={segment.choiceId} data-fill-choice={segment.choiceId} data-given="true" className="inline-flex max-w-full flex-wrap items-baseline gap-1">
            {labelNode}
            <span className="sr-only">{givenLabel}: </span>
            <span className="inline-flex flex-wrap items-center gap-1">
              {segment.options.map((opt, optIdx) => {
                const isAnswer = opt.optionId === segment.correctOptionId
                const pill = (
                  <span
                    key={opt.optionId}
                    data-given-selected={isAnswer ? 'true' : undefined}
                    className={
                      isAnswer
                        ? 'eb-given-choice-selected inline-flex items-center rounded-full border px-2 py-0.5 text-sm font-semibold'
                        : 'eb-muted-ink inline-flex items-center rounded-md px-1.5 py-0.5 text-sm'
                    }
                  >
                    {renderInlineEmphasis(opt.label)}
                  </span>
                )
                if (!leadingPunct || optIdx !== segment.options.length - 1) return pill
                return (
                  <span key={opt.optionId} className="inline-flex items-center">
                    {pill}
                    <span data-fill-choice-trailing="" className="shrink-0">{leadingPunct}</span>
                  </span>
                )
              })}
            </span>
          </span>
        )
      }
      const givenValue = segment.acceptedAnswers?.[0] ?? ''
      return (
        <span key={segment.blankId} data-given="true" className="inline max-w-full">
          {labelNode}
          <span className="sr-only">{givenLabel}: </span>
          <span className="eb-f-given eb-given-answer px-1 italic">{renderInlineEmphasis(givenValue)}</span>
          {leadingPunct ? <span>{leadingPunct}</span> : null}
          {segment.hint !== undefined ? (
            <span data-segment-hint="" className="eb-muted-ink ml-1 text-xs">
              ({renderInlineEmphasis(segment.hint)})
            </span>
          ) : null}
        </span>
      )
    }

    answerOrdinal += 1
    const ariaLabel =
      segment.label !== undefined
        ? `${blockPrompt ?? ''} ${stripInlineEmphasis(segment.label)}`.trim()
        : `${blockPrompt ?? ''} #${itemNumber}${answerSegmentCount > 1 ? `.${String(answerOrdinal)}` : ''}`.trim()
    const segHintId =
      segment.hint !== undefined
        ? `seg-hint-${segment.kind === 'blank' ? segment.blankId : segment.choiceId}`
        : undefined
    const segDescribedBy = [describedBy, segHintId].filter((id): id is string => id !== undefined).join(' ') || undefined
    const segHintNode =
      segment.hint !== undefined ? (
        <span id={segHintId} data-segment-hint="" className="eb-muted-ink text-xs">
          ({renderInlineEmphasis(segment.hint)})
        </span>
      ) : null

    if (segment.kind === 'choice') {
      return (
        <span key={segment.choiceId} className="inline-flex max-w-full flex-wrap items-baseline gap-1">
          {labelNode}
          <FillChoiceSegment
            choiceId={segment.choiceId}
            options={segment.options}
            answer={answersByItem[segment.choiceId]}
            status={statusOf(segment.choiceId)}
            correctOptionId={isAnswerRevealed?.(segment.choiceId) ? segment.correctOptionId : undefined}
            disabled={lockedOf(segment.choiceId)}
            ariaLabel={ariaLabel}
            trailing={leadingPunct}
            describedBy={segDescribedBy}
            onPick={(optionId) => host.onAnswerChange(refOf(segment.choiceId), { kind: 'choice', optionIds: [optionId] })}
            host={host}
          />
          {segHintNode}
        </span>
      )
    }
    const answer = answersByItem[segment.blankId]
    const val = answer?.kind === 'text' ? answer.value : ''
    const st = statusOf(segment.blankId)
    const spacingNote = spacingNoteOf?.(segment.blankId)
    const spacingId = spacingNote !== undefined ? `seg-space-${segment.blankId}` : undefined
    const refAnswer = isAnswerRevealed?.(segment.blankId) ? referenceAnswerOf?.(segment.blankId) : undefined
    const ansId = refAnswer !== undefined ? `seg-ans-${segment.blankId}` : undefined
    const blankDescribedBy = [segDescribedBy, ansId, spacingId].filter((id): id is string => id !== undefined).join(' ') || undefined

    return (
      <span key={segment.blankId} data-fill-blank="" data-grade-status={st} className="inline-flex flex-wrap items-baseline gap-1.5">
        {labelNode}
        <span data-fill-blank="" className="inline-flex items-baseline whitespace-nowrap">
          <AnswerBlankInput
            value={val}
            ariaLabel={ariaLabel}
            describedBy={blankDescribedBy}
            status={st}
            acceptedAnswers={segment.size === undefined ? segment.acceptedAnswers : undefined}
            sizePreset={segment.size}
            disabled={lockedOf(segment.blankId)}
            onChange={(nextVal) => host.onAnswerChange(refOf(segment.blankId), { kind: 'text', value: nextVal })}
          />
          {leadingPunct ? <span>{leadingPunct}</span> : null}
        </span>
        {segHintNode}
        {st && st !== 'unavailable_media' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
        {refAnswer !== undefined ? (
          <span id={ansId} data-revealed-answer={segment.blankId} className="eb-revealed-answer">
            {host.t('ebook.exercise.answerPrefix')}: {renderInlineEmphasis(refAnswer)}
          </span>
        ) : null}
        {spacingNote !== undefined ? (
          <span id={spacingId} data-spacing-note={segment.blankId} className="eb-revealed-answer">
            {host.t('ebook.exercise.spacingNote')}: {renderInlineEmphasis(spacingNote)}
          </span>
        ) : null}
      </span>
    )
  })
}

export function buildContextualAriaLabel(
  segments: FillSegments,
  segIdx: number,
  segment: Extract<ExerciseFillSegment, { kind: 'blank' | 'choice' }>,
  itemNumber: string,
  blockPrompt: string | undefined,
  answerOrdinal: number,
  answerSegmentCount: number,
): string {
  const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
  const beforeSnippet = prev?.kind === 'text' ? stripInlineEmphasis(prev.text).trim().slice(-28).trim() : ''
  const next = segments[segIdx + 1]
  const afterSnippet = next?.kind === 'text' ? stripInlineEmphasis(next.text).trim().slice(0, 18).trim() : ''
  const context = [beforeSnippet, afterSnippet].filter(Boolean).join(' … ')
  const labelPart = segment.label !== undefined ? stripInlineEmphasis(segment.label) : ''
  const prefix = itemNumber
    ? `${itemNumber}${answerSegmentCount > 1 && !labelPart ? `.${String(answerOrdinal)}` : ''}`
    : !labelPart
      ? `#${String(answerOrdinal)}`
      : ''
  const lead = [prefix, labelPart].filter(Boolean).join(' ')
  if (context.length > 0) return [lead, context].filter(Boolean).join(' — ')
  if (lead.length > 0) return lead
  return (blockPrompt ?? '').trim().slice(0, 40)
}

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

export function splitSegmentsByNewline(segments: readonly ExerciseFillSegment[]): (readonly ExerciseFillSegment[])[] {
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
