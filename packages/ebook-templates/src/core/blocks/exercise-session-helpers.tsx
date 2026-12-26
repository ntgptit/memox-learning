import type { ReactNode } from 'react'

import { explanationLangAttrs, type BilingualParts } from '../explanation/lang-attrs.ts'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useHost } from '../kit/context.tsx'
import type { ResolvedOptionalCapabilities } from '../kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  exerciseBlockItems,
  exerciseFillItemSegments,
  isExerciseFillContextItem,
  type EbookExerciseBlock,
} from '../schema/index.ts'
import type { ExerciseQuestionGroupRef } from '../strategies/contracts.ts'
import type { EbookStrategies } from '../strategies/contracts.ts'
import { EbookFlagSvg } from './flags.tsx'

const LEADING_PUNCT_RE = /^([?,.:;!)\]}\u3002\uFF1F\uFF0C\uFF01\uFF1A\uFF1B\uFF09\uFF3D\u300D\u300F\u3009\u300B\u201D\u2019]+)/

export function extractLeadingPunctuation(text: string | undefined): { leading: string; rest: string } {
  if (!text) return { leading: '', rest: '' }
  const match = LEADING_PUNCT_RE.exec(text)
  if (!match || !match[1]) return { leading: '', rest: text }
  return { leading: match[1], rest: text.slice(match[1].length) }
}

export function NumberedRow({
  number,
  children,
  className,
}: {
  number: ReactNode
  children: ReactNode
  className?: string
}): ReactNode {
  return (
    <div data-numbered-row="" className={`flex items-baseline gap-2 ${className ?? ''}`}>
      <span data-numbered-sign="" className="shrink-0">{number}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

const EXAM_DIRECTIVE_END_RE =
  /(?:고르십시오|답하십시오|쓰십시오|찾으십시오|마시오|고르세요)\.?(\s*[(\uFF08][^)\uFF09]*\d+\s*점[^)\uFF09]*[)\uFF09])?\s*$/
const BULLET_PARAGRAPH_RE = /^\s*[●•·▪▣\-–]/

export type ExamStemKind = 'directive' | 'material'

export function classifyExamStem(source: string | undefined): ExamStemKind | undefined {
  if (!source) return undefined
  const trimmed = source.trim()
  if (trimmed.length === 0) return undefined
  return EXAM_DIRECTIVE_END_RE.test(trimmed) ? 'directive' : 'material'
}

export function BilingualPrompt({
  source,
  translated,
  explanationLang,
  className,
  preserveLines = false,
  stemKind,
}: BilingualParts & {
  className: string
  preserveLines?: boolean
  stemKind?: ExamStemKind
}): ReactNode {
  const host = useHost()
  if (!source && !translated) return null
  const lines = preserveLines ? 'whitespace-pre-line ' : ''
  if (!source) {
    return (
      <span lang={host.translationLang} className={`${lines}${className}`}>
        {translated ? renderInlineEmphasis(translated) : null}
      </span>
    )
  }
  if (preserveLines && source.includes('\n\n')) {
    const paragraphs = source.split(/\n{2,}/)
    return (
      <span className="flex min-w-0 flex-col gap-2.5">
        {paragraphs.map((para, idx) => {
          const isDirective = idx === 0 && EXAM_DIRECTIVE_END_RE.test(para.trim())
          const isBullet = BULLET_PARAGRAPH_RE.test(para)
          const paraKind: ExamStemKind | undefined = isDirective ? 'directive' : isBullet ? undefined : 'material'
          return (
            <span
              key={idx}
              {...explanationLangAttrs(explanationLang)}
              data-exam-stem={paraKind}
              className={`${lines}${isDirective ? className : isBullet ? 'text-pretty text-sm font-normal leading-relaxed' : 'text-pretty text-base font-normal leading-relaxed'}`}
            >
              {renderInlineEmphasis(para)}
            </span>
          )
        })}
        {translated ? (
          <span lang={host.translationLang} className={`${lines}eb-muted-ink text-pretty text-sm`}>
            {renderInlineEmphasis(translated)}
          </span>
        ) : null}
      </span>
    )
  }
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span {...explanationLangAttrs(explanationLang)} data-exam-stem={stemKind} className={`${lines}${className}`}>
        {renderInlineEmphasis(source)}
      </span>
      {translated ? (
        <span lang={host.translationLang} className={`${lines}eb-muted-ink text-pretty text-sm`}>
          {renderInlineEmphasis(translated)}
        </span>
      ) : null}
    </span>
  )
}

/** Puts a pictogram on the baseline of the text next to it. */
function TextLevelMedia({ children }: { children: ReactNode }): ReactNode {
  return (
    <span className="inline-flex shrink-0 items-center text-sm">
      <span aria-hidden="true" className="w-0">{'\u200b'}</span>
      {children}
    </span>
  )
}

export function renderItemMedia(
  {
    host,
    capabilities,
    strategies,
  }: { readonly host: EbookRuntimeHost; readonly capabilities: ResolvedOptionalCapabilities; readonly strategies: EbookStrategies },
  media: { flagCode?: string; assetId?: string; alt?: string },
  alt: string,
  size?: 'large',
): ReactNode {
  if (media.flagCode) {
    const flag = <EbookFlagSvg code={media.flagCode} />
    return strategies.itemPictures === undefined ? <TextLevelMedia>{flag}</TextLevelMedia> : flag
  }
  if (!media.assetId) return null
  const src = host.resolveMediaUrl(media.assetId)
  const meta = host.resolveMediaMeta?.(media.assetId)
  const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
  const rawAlt = useMetaAlt ? meta!.alt! : (media.alt ?? meta?.alt ?? alt)
  const resolvedAlt = stripInlineEmphasis(rawAlt)
  if (src) {
    const picture = (
      <img
        src={src}
        alt={resolvedAlt}
        data-media-size={size ?? 'default'}
        data-media-slot={media.assetId}
        className={size === 'large' ? 'max-h-56 w-auto max-w-full shrink-0 rounded-lg object-contain' : strategies.itemPictures === undefined ? 'size-8 shrink-0 rounded object-cover' : 'eb-item-picture shrink-0 rounded object-contain'}
      />
    )
    return size === undefined && strategies.itemPictures === undefined ? <TextLevelMedia>{picture}</TextLevelMedia> : picture
  }
  if (capabilities.MissingPicture === undefined || (size === undefined && !media.alt && !meta?.alt)) return null
  return (
    <capabilities.MissingPicture
      place={size === 'large' ? 'item-large' : 'item'}
      slotId={media.assetId}
      name={resolvedAlt}
      description={rawAlt}
      descriptionLang={useMetaAlt ? host.translationLang : undefined}
      aspectRatio={meta?.width && meta?.height ? `${String(meta.width)} / ${String(meta.height)}` : undefined}
    />
  )
}

export function ungradedAnswerIds(block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>): Set<string> {
  const ids = new Set<string>()
  if (block.kind === 'exercise-choice') {
    for (const item of exerciseBlockItems(block.payload)) if (item.ungraded === true) ids.add(item.itemId)
  } else if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      for (const segment of exerciseFillItemSegments(item)) {
        if (segment.kind === 'blank' && segment.open === true && segment.given !== true) ids.add(segment.blankId)
      }
    }
  } else if (block.kind === 'exercise-table') {
    for (const row of block.payload.rows) for (const cell of row.cells) if (cell.kind === 'check') ids.add(cell.itemId)
  }
  return ids
}

function cleanItemSourceLabel(raw: string | undefined, fallbackNumber: number): string {
  if (raw !== undefined) {
    const cleaned = raw.trim().replace(/^[(\s]+|[)\s.]+$/g, '')
    if (cleaned.length > 0) return cleaned
  }
  return String(fallbackNumber)
}

export function buildQuestionGroups(block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>): ExerciseQuestionGroupRef[] {
  const groups: ExerciseQuestionGroupRef[] = []
  let seq = 0
  if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (isExerciseFillContextItem(item)) continue
      const gradableSegs =
        item.segments !== undefined || item.lines !== undefined
          ? exerciseFillItemSegments(item).flatMap((seg) => {
              if (seg.kind === 'text' || seg.given === true) return []
              if (seg.kind === 'blank' && seg.open === true) return []
              return [{ id: seg.kind === 'blank' ? seg.blankId : seg.choiceId, label: seg.label }]
            })
          : [{ id: item.itemId, label: undefined }]
      if (gradableSegs.length === 0) continue
      const hasLabeledSubBlanks = gradableSegs.length >= 2 && gradableSegs.every((s) => s.label !== undefined)
      if (hasLabeledSubBlanks) {
        gradableSegs.forEach((seg, sIdx) => {
          groups.push({ label: cleanItemSourceLabel(seg.label, sIdx + 1), targetIds: [seg.id] })
        })
      } else {
        seq += 1
        groups.push({ label: cleanItemSourceLabel(item.sourceLabel, seq), targetIds: gradableSegs.map((s) => s.id) })
      }
    }
    return groups
  }
  if (block.kind === 'exercise-choice' || block.kind === 'exercise-order' || block.kind === 'exercise-write') {
    for (const item of exerciseBlockItems(block.payload)) {
      if ('given' in item && item.given === true) continue
      seq += 1
      const label = 'sourceLabel' in item ? item.sourceLabel : undefined
      groups.push({ label: cleanItemSourceLabel(label, seq), targetIds: [item.itemId] })
    }
    return groups
  }
  if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) {
      if (item.given === true) continue
      seq += 1
      groups.push({ label: cleanItemSourceLabel(item.sourceLabel, seq), targetIds: [item.itemId] })
    }
    return groups
  }
  return groups
}
