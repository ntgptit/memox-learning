import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookBlankInput, BookGradeBadge, BookRevealDisclosure, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  translationKey,
  type EbookAnswerValue,
  type EbookItemGradeStatus,
  type ExerciseFillLine,
  type ExerciseFillSegment,
} from '../schema/index.ts'
import { FillChoiceSegment } from './exercise-groups.tsx'
import { extractLeadingPunctuation } from './exercise-session.tsx'
import { resolveTranslation } from './translation-text.ts'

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
  const beforeSnippet =
    prev?.kind === 'text' ? stripInlineEmphasis(prev.text).trim().slice(-28).trim() : ''
  const next = segments[segIdx + 1]
  const afterSnippet =
    next?.kind === 'text' ? stripInlineEmphasis(next.text).trim().slice(0, 18).trim() : ''
  const context = [beforeSnippet, afterSnippet].filter(Boolean).join(' … ')
  const prefix = itemNumber
    ? `${itemNumber}${answerSegmentCount > 1 ? `.${String(answerOrdinal)}` : ''}`
    : `#${String(answerOrdinal)}`
  if (context.length > 0) return `${prefix} ${context}`.trim()
  return `${blockPrompt ?? ''} ${prefix}`.trim()
}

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
              <span className="eb-f-given eb-given-answer px-1 italic">
                {renderInlineEmphasis(givenValue)}
              </span>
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
          <span className="eb-f-given eb-given-answer italic">
            {renderInlineEmphasis(givenValue)}
          </span>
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
    const ariaLabel = buildContextualAriaLabel(
      segments,
      segIdx,
      segment,
      itemNumber,
      blockPrompt,
      answerOrdinal,
      answerSegmentCount,
    )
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

export function renderFillSegments({
  segments,
  blockPrompt,
  itemNumber,
  answersByItem,
  statusOf,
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
      return <span key={`txt-${segIdx}`}>{renderInlineEmphasis(textToRender)}</span>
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
          <span className="eb-f-given eb-given-answer px-1 italic">
            {renderInlineEmphasis(givenValue)}
          </span>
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
    const blankDescribedBy = [segDescribedBy, spacingId].filter((id): id is string => id !== undefined).join(' ') || undefined
    const longestAccepted = (segment.acceptedAnswers ?? []).reduce((max, ans) => Math.max(max, ans.trim().length), 0)
    const minChars =
      segment.size === undefined && longestAccepted > 0
        ? Math.max(7, Math.min(34, Math.round(longestAccepted * 1.45) + 3))
        : undefined

    return (
      <span key={segment.blankId} data-grade-status={st} className="inline-flex max-w-full flex-wrap items-baseline gap-1.5">
        {labelNode}
        <span className="inline-flex max-w-full items-baseline whitespace-nowrap">
          <BookBlankInput
            value={val}
            ariaLabel={ariaLabel}
            describedBy={blankDescribedBy}
            status={st}
            minChars={minChars}
            sizePreset={segment.size}
            disabled={lockedOf(segment.blankId)}
            onChange={(nextVal) => host.onAnswerChange(refOf(segment.blankId), { kind: 'text', value: nextVal })}
          />
          {leadingPunct ? <span>{leadingPunct}</span> : null}
        </span>
        {segHintNode}
        {st && st !== 'unavailable_media' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
        {spacingNote !== undefined ? (
          <span id={spacingId} data-spacing-note={segment.blankId} className="eb-revealed-answer">
            {host.t('ebook.exercise.spacingNote')}: {renderInlineEmphasis(spacingNote)}
          </span>
        ) : null}
      </span>
    )
  })
}

export function renderFillLines({
  lines,
  isContext,
  inlineFlow = false,
  preserveNewlines = false,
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
  isPassageBox = false,
}: {
  lines: readonly ExerciseFillLine[]
  isContext: boolean
  inlineFlow?: boolean
  preserveNewlines?: boolean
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
  isPassageBox?: boolean
}): ReactNode {
  if (inlineFlow) {
    const hasSpeaker = lines.some((l) => Boolean(l.speaker))
    return (
      <div data-fill-lines="" data-solo={!hasSpeaker ? 'true' : undefined} className="eb-f-lines">
        {lines.map((line) => {
          const lineText = line.segments.map((s) => (s.kind === 'text' ? s.text : '')).join('')
          const lineTr = resolveTranslation(host, translationKey.line(line.lineId), lineText || undefined)
          const trimmedLine = lineText.trim()
          const isPassageHeading =
            isPassageBox &&
            !hasSpeaker &&
            line.segments.every((s) => s.kind === 'text') &&
            trimmedLine.startsWith('〈') &&
            trimmedLine.endsWith('〉')
          const isPassageBullet = isPassageBox && !hasSpeaker && !isPassageHeading && /^\s*•\s/.test(lineText)
          const lineBlankCount = line.segments.filter((s) => s.kind !== 'text').length
          const rendered = isContext
            ? { content: renderContextSegments(line.segments), statusNodes: [] as ReactNode[], hasLineBlank: false }
            : renderInlineFlowSegments({
                segments: line.segments,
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
                inlineLineBlanks: isPassageBox || lineBlankCount >= 2,
              })
          return (
            <div key={line.lineId} className="contents">
              {line.speaker ? (
                <span className="eb-f-who">{renderInlineEmphasis(line.speaker)}</span>
              ) : null}
              <p
                data-fill={rendered.hasLineBlank ? 'line' : undefined}
                data-passage-heading={isPassageHeading ? 'true' : undefined}
                data-passage-bullet={isPassageBullet ? 'true' : undefined}
                className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}
              >
                {rendered.content}
              </p>
              {rendered.statusNodes.length > 0 ? (
                <div className="eb-f-status">{rendered.statusNodes}</div>
              ) : null}
              {lineTr ? (
                <p lang={host.translationLang} className="eb-f-tr eb-muted-ink text-pretty text-sm">
                  {renderInlineEmphasis(lineTr)}
                </p>
              ) : null}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div data-fill-lines="" className="flex min-w-0 flex-1 flex-col gap-1.5">
      {lines.map((line) => {
        const lineText = line.segments.map((s) => (s.kind === 'text' ? s.text : '')).join('')
        const lineTr = resolveTranslation(host, translationKey.line(line.lineId), lineText || undefined)
        return (
          <div key={line.lineId} className="flex flex-col gap-0.5">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1.5">
              {line.speaker ? (
                <strong className="eb-accent-ink shrink-0 text-base font-bold">
                  {renderInlineEmphasis(line.speaker)}
                  <span data-speaker-colon="">:</span>
                </strong>
              ) : null}
              {isContext
                ? renderContextSegments(line.segments)
                : renderFillSegments({
                    segments: line.segments,
                    blockPrompt,
                    itemNumber,
                    answersByItem,
                    statusOf,
                    spacingNoteOf,
                    refOf,
                    host,
                    lockedOf,
                    describedBy,
                  })}
            </div>
            {lineTr ? (
              <p lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                {renderInlineEmphasis(lineTr)}
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
