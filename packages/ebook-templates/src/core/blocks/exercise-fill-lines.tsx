import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { renderInlineEmphasis } from '../primitives/index.ts'
import {
  translationKey,
  type EbookAnswerValue,
  type EbookItemGradeStatus,
  type ExerciseFillLine,
} from '../schema/index.ts'
import { renderInlineFlowSegments } from './exercise-fill-inline.tsx'
import { renderContextSegments, renderFillSegments, splitSegmentsByNewline } from './exercise-fill-segments.tsx'
import { resolveTranslation } from './translation-text.ts'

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
            isPassageBox && !hasSpeaker && line.segments.every((s) => s.kind === 'text') && trimmedLine.startsWith('〈') && trimmedLine.endsWith('〉')
          const isPassageBullet = isPassageBox && !hasSpeaker && !isPassageHeading && /^\s*•\s/.test(lineText)
          const subLines = (preserveNewlines ? [line.segments] : splitSegmentsByNewline(line.segments)).map((segments) =>
            isContext
              ? { content: renderContextSegments(segments), statusNodes: [] as ReactNode[], hasLineBlank: false }
              : renderInlineFlowSegments({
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
                  inlineLineBlanks: isPassageBox || segments.filter((s) => s.kind !== 'text').length >= 2,
                }),
          )
          const statusNodes = subLines.flatMap((sub) => sub.statusNodes)
          return (
            <div key={line.lineId} className="contents">
              {line.speaker ? <span className="eb-f-who">{renderInlineEmphasis(line.speaker)}</span> : null}
              {subLines.map((sub, subIdx) => (
                <p
                  key={`sub-${String(subIdx)}`}
                  data-fill={sub.hasLineBlank ? 'line' : undefined}
                  data-passage-heading={isPassageHeading ? 'true' : undefined}
                  data-passage-bullet={isPassageBullet ? 'true' : undefined}
                  className={`eb-f-text${preserveNewlines ? ' whitespace-pre-line' : ''}`}
                >
                  {sub.content}
                </p>
              ))}
              {statusNodes.length > 0 ? <div className="eb-f-status">{statusNodes}</div> : null}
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
            {lineTr ? <p lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(lineTr)}</p> : null}
          </div>
        )
      })}
    </div>
  )
}
