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
        <span key={segment.blankId} data-given="true" className="inline-flex items-baseline whitespace-nowrap">
          {labelNode}
          <span className="sr-only">{givenLabel}: </span>
          <span className="eb-given-answer inline-block border-b-[1.5px] px-1.5 italic">
            {renderInlineEmphasis(givenValue)}
          </span>
          {leadingPunct ? <span>{leadingPunct}</span> : null}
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
    const longestAccepted = (segment.acceptedAnswers ?? []).reduce((max, ans) => Math.max(max, ans.trim().length), 0)
    const minChars = longestAccepted > 0 ? Math.max(7, Math.min(34, Math.round(longestAccepted * 1.45) + 3)) : undefined

    return (
      <span key={segment.blankId} data-grade-status={st} className="inline-flex max-w-full flex-wrap items-baseline gap-1.5">
        {labelNode}
        <span className="inline-flex max-w-full items-baseline whitespace-nowrap">
          <BookBlankInput
            value={val}
            ariaLabel={ariaLabel}
            describedBy={segDescribedBy}
            status={st}
            minChars={minChars}
            disabled={lockedOf(segment.blankId)}
            onChange={(nextVal) => host.onAnswerChange(refOf(segment.blankId), { kind: 'text', value: nextVal })}
          />
          {leadingPunct ? <span>{leadingPunct}</span> : null}
        </span>
        {segHintNode}
        {st && st !== 'unavailable_media' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
      </span>
    )
  })
}

export function renderFillLines({
  lines,
  isContext,
  blockPrompt,
  itemNumber,
  answersByItem,
  statusOf,
  refOf,
  host,
  lockedOf,
  describedBy,
}: {
  lines: readonly ExerciseFillLine[]
  isContext: boolean
  blockPrompt: string | undefined
  itemNumber: string
  answersByItem: Record<string, EbookAnswerValue | undefined>
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  refOf: (itemId: string) => { blockId: string; itemId: string; exerciseVersion: number }
  host: EbookRuntimeHost
  lockedOf: (itemId: string) => boolean
  describedBy?: string
}): ReactNode {
  return (
    <div data-fill-lines="" className="flex min-w-0 flex-1 flex-col gap-1.5">
      {lines.map((line) => {
        const lineText = line.segments.map((s) => (s.kind === 'text' ? s.text : '')).join('')
        const lineTr = resolveTranslation(host, translationKey.line(line.lineId), lineText || undefined)
        return (
          <div key={line.lineId} className="flex flex-col gap-0.5">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1.5">
              {line.speaker ? <strong className="eb-accent-ink shrink-0 text-base font-bold">{renderInlineEmphasis(line.speaker)}:</strong> : null}
              {isContext
                ? renderContextSegments(line.segments)
                : renderFillSegments({
                    segments: line.segments,
                    blockPrompt,
                    itemNumber,
                    answersByItem,
                    statusOf,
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
