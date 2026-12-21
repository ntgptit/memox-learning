import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookBlankInput, BookGradeBadge, BookRevealDisclosure, renderInlineEmphasis } from '../primitives/index.ts'
import type { EbookAnswerValue, EbookExerciseBlock, EbookItemGradeStatus, ExerciseFillSegment } from '../schema/index.ts'
import { FillChoiceSegment } from './exercise-groups.tsx'
import { extractLeadingPunctuation } from './exercise-session.tsx'

type FillSegments = NonNullable<NonNullable<Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>['payload']['items']>[number]['segments']>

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
    segment.kind === 'blank' && segment.open === true && segment.sampleAnswer !== undefined && isRevealed(segment.blankId)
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
  const answerSegmentCount = segments.filter((segment) => segment.kind !== 'text').length
  let answerOrdinal = 0
  return segments.map((segment, segIdx) => {
    if (segment.kind !== 'text') answerOrdinal += 1
    const ariaLabel = `${blockPrompt ?? ''} #${itemNumber}${answerSegmentCount > 1 ? `.${String(answerOrdinal)}` : ''}`.trim()
    if (segment.kind === 'text') {
      const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
      const textToRender = prev !== undefined && prev.kind !== 'text' ? extractLeadingPunctuation(segment.text).rest : segment.text
      if (textToRender.length === 0) return null
      return <span key={`txt-${segIdx}`}>{renderInlineEmphasis(textToRender)}</span>
    }

    const next = segments[segIdx + 1]
    const leadingPunct = next?.kind === 'text' ? extractLeadingPunctuation(next.text).leading : ''
    if (segment.kind === 'choice') {
      return (
        <FillChoiceSegment
          key={segment.choiceId}
          choiceId={segment.choiceId}
          options={segment.options}
          answer={answersByItem[segment.choiceId]}
          status={statusOf(segment.choiceId)}
          disabled={lockedOf(segment.choiceId)}
          ariaLabel={ariaLabel}
          trailing={leadingPunct}
          describedBy={describedBy}
          onPick={(optionId) => host.onAnswerChange(refOf(segment.choiceId), { kind: 'choice', optionIds: [optionId] })}
          host={host}
        />
      )
    }
    const answer = answersByItem[segment.blankId]
    const val = answer?.kind === 'text' ? answer.value : ''
    const st = statusOf(segment.blankId)

    return (
      <span key={segment.blankId} data-grade-status={st} className="inline-flex flex-wrap items-baseline gap-1.5">
        <span className="inline-flex items-baseline whitespace-nowrap">
          <BookBlankInput
            value={val}
            ariaLabel={ariaLabel}
            describedBy={describedBy}
            status={st}
            disabled={lockedOf(segment.blankId)}
            onChange={(nextVal) => host.onAnswerChange(refOf(segment.blankId), { kind: 'text', value: nextVal })}
          />
          {leadingPunct ? <span>{leadingPunct}</span> : null}
        </span>
        {st && st !== 'unavailable_media' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
      </span>
    )
  })
}
