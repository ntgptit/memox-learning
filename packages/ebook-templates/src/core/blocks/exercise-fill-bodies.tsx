import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../primitives/index.ts'
import type { EbookExerciseBlock, ExerciseFillLine } from '../schema/index.ts'
import type { FillInlineFlowOptions } from '../strategies/contracts.ts'
import {
  renderContextSegments,
  renderFillLines,
  renderFillSegments,
  renderInlineFlowSegments,
  splitSegmentsByNewline,
} from './exercise-fill-segments.tsx'
import type { ExerciseSession } from './exercise-session.tsx'
import { fillSentenceTranslation } from './exercise-translations.ts'
import { FillSentenceTranslation, withSentenceTranslation } from './fill-sentence.tsx'

type FillBlock = Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>
type FillItem = NonNullable<FillBlock['payload']['items']>[number]

export interface FillBodyBuildersContext {
  readonly item: FillItem
  readonly isContext: boolean
  readonly preserveNewlines: boolean
  readonly numLabel: string
  readonly media: ReactNode
  readonly audioCueNode: ReactNode
  readonly describedBy: string | undefined
  readonly session: ExerciseSession
}

export function createFillBodyBuilders(ctx: FillBodyBuildersContext): {
  readonly renderInlineFlowLinesRange: (start: number, end?: number, opts?: FillInlineFlowOptions) => ReactNode
  readonly renderInlineFlowBody: (opts?: FillInlineFlowOptions) => ReactNode
  readonly renderStandardBody: () => ReactNode
  readonly renderBubbleLine: (line: ExerciseFillLine) => ReactNode
} {
  const { item, isContext, preserveNewlines, numLabel, media, audioCueNode, describedBy, session } = ctx
  const {
    answerHost,
    blockPrompt,
    answersByItem,
    statusOf,
    lockedOf,
    isAnswerRevealed,
    referenceAnswerOf,
    spacingNoteOf,
    refOf,
    host,
  } = session
  const sentenceTr = fillSentenceTranslation(host, item, lockedOf)

  const renderFlowLines = (lines: readonly ExerciseFillLine[], opts?: FillInlineFlowOptions): ReactNode =>
    renderFillLines({
      lines,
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
      isPassageBox: opts?.flow === 'prose',
    })

  const renderInlineFlowLinesRange = (start: number, end?: number, opts?: FillInlineFlowOptions): ReactNode =>
    renderFlowLines((item.lines ?? []).slice(start, end), opts)

  const renderBubbleLine = (line: ExerciseFillLine): ReactNode => renderFlowLines([{ ...line, speaker: undefined }])

  const renderInlineFlowBody = (opts?: FillInlineFlowOptions): ReactNode => {
    const activeMedia = opts?.mediaPlacement === 'external' ? null : media
    if (item.lines !== undefined) {
      return (
        <div data-media-row="" className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          {activeMedia}
          {audioCueNode}
          {renderInlineFlowLinesRange(0, undefined, opts)}
        </div>
      )
    }
    if (isContext) {
      return (
        <div className="eb-f-lines" data-solo={!item.speaker ? 'true' : undefined}>
          {activeMedia}
          {item.speaker ? <span className="eb-f-who">{renderInlineEmphasis(item.speaker)}</span> : null}
          <p className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}>
            {audioCueNode}
            {renderContextSegments(item.segments ?? [])}
          </p>
          <FillSentenceTranslation text={sentenceTr} host={host} />
        </div>
      )
    }
    const proseFlow = opts?.flow === 'prose'
    const subLineSegments = splitSegmentsByNewline(item.segments ?? [])
    const renderedSubLines = subLineSegments.map((subSegs) => {
      const subBlankCount = subSegs.filter((s) => s.kind !== 'text').length
      const inlineLineBlanks = opts?.lineBlanks === 'inline' || proseFlow || subBlankCount >= 2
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
              data-passage-prose={proseFlow && !item.speaker ? 'true' : undefined}
              className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}
            >
              {subIdx === 0 ? audioCueNode : null}
              {rendered.content}
            </p>
          </div>
        ))}
        {allStatusNodes.length > 0 ? <div className="eb-f-status">{allStatusNodes}</div> : null}
        <FillSentenceTranslation text={sentenceTr} host={host} />
      </div>
    )
  }

  const renderStandardBody = (): ReactNode => {
    if (item.lines !== undefined) {
      return (
        <div data-media-row="" className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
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
            isAnswerRevealed: isContext ? undefined : isAnswerRevealed,
            referenceAnswerOf: isContext ? undefined : referenceAnswerOf,
            refOf,
            host: answerHost,
            lockedOf,
            describedBy,
          })}
        </div>
      )
    }
    if (isContext) {
      return withSentenceTranslation(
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
        </div>,
        sentenceTr,
        host,
      )
    }
    return withSentenceTranslation(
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
          isAnswerRevealed,
          referenceAnswerOf,
          spacingNoteOf,
          refOf,
          host: answerHost,
          lockedOf,
          describedBy,
        })}
      </div>,
      sentenceTr,
      host,
    )
  }

  return { renderInlineFlowLinesRange, renderInlineFlowBody, renderStandardBody, renderBubbleLine }
}
