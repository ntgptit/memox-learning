import { useCallback, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react'

import { EbookFlagSvg } from '../../core/blocks/flags.tsx'
import { useHost } from '../../core/kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/index.ts'
import type { EbookBlock, EbookItemGradeStatus } from '../../core/schema/index.ts'

export type MatchBlock = Extract<EbookBlock, { kind: 'exercise-match' }>

export const KGIU_DEFAULT_MATCH_BADGES = 'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣ'
export const KGIU_JAMO_MATCH_BADGES = '㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭'

export function alphaBadge(index: number, badges: string = KGIU_DEFAULT_MATCH_BADGES): string {
  return index >= 0 && index < badges.length ? badges[index]! : `(${String(index + 1)})`
}

export function computeLeftNumbers(leftItems: MatchBlock['payload']['leftItems']): string[] {
  const result: string[] = []
  let seqNum = 0
  for (const left of leftItems) {
    if (left.sourceLabel !== undefined) {
      result.push(left.sourceLabel)
    } else if (left.given === true) {
      result.push('')
    } else {
      seqNum += 1
      result.push(`(${String(seqNum)})`)
    }
  }
  return result
}

export interface MatchLineCoord {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
  kind: 'given' | 'user' | 'correct' | 'incorrect' | 'revealed'
}

export function useMatchLineCoords({
  containerRef,
  leftDotRefs,
  rightDotRefs,
  leftItems,
  pairedOptionOf,
  statusOf,
  isAnswerRevealed,
  correctPairByLeft,
}: {
  containerRef: RefObject<HTMLDivElement | null>
  leftDotRefs: RefObject<Map<string, HTMLSpanElement | null>>
  rightDotRefs: RefObject<Map<string, HTMLSpanElement | null>>
  leftItems: MatchBlock['payload']['leftItems']
  pairedOptionOf: (itemId: string) => string | null
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  isAnswerRevealed: (itemId: string) => boolean
  correctPairByLeft: ReadonlyMap<string, string>
}): MatchLineCoord[] {
  const [lines, setLines] = useState<MatchLineCoord[]>([])

  const recomputeLines = useCallback(() => {
    const root = containerRef.current
    if (!root) return
    const rootRect = root.getBoundingClientRect()
    if (rootRect.width === 0) return
    const next: MatchLineCoord[] = []
    for (const left of leftItems) {
      const leftDot = leftDotRefs.current.get(left.itemId)
      if (!leftDot) continue
      const lr = leftDot.getBoundingClientRect()
      const x1 = lr.left + lr.width / 2 - rootRect.left
      const y1 = lr.top + lr.height / 2 - rootRect.top

      const optId = pairedOptionOf(left.itemId)
      if (optId) {
        const rightDot = rightDotRefs.current.get(optId)
        if (rightDot) {
          const rr = rightDot.getBoundingClientRect()
          const st = left.given === true ? undefined : statusOf(left.itemId)
          next.push({
            key: `u-${left.itemId}-${optId}`,
            x1,
            y1,
            x2: rr.left + rr.width / 2 - rootRect.left,
            y2: rr.top + rr.height / 2 - rootRect.top,
            kind: left.given === true ? 'given' : st === 'correct' ? 'correct' : st === 'incorrect' ? 'incorrect' : 'user',
          })
        }
      }
      if (isAnswerRevealed(left.itemId)) {
        const correctOptId = correctPairByLeft.get(left.itemId)
        if (correctOptId && correctOptId !== optId) {
          const rightDot = rightDotRefs.current.get(correctOptId)
          if (rightDot) {
            const rr = rightDot.getBoundingClientRect()
            next.push({
              key: `r-${left.itemId}-${correctOptId}`,
              x1,
              y1,
              x2: rr.left + rr.width / 2 - rootRect.left,
              y2: rr.top + rr.height / 2 - rootRect.top,
              kind: 'revealed',
            })
          }
        }
      }
    }
    setLines(next)
  }, [containerRef, leftDotRefs, rightDotRefs, leftItems, pairedOptionOf, statusOf, isAnswerRevealed, correctPairByLeft])

  useLayoutEffect(() => {
    recomputeLines()
    const root = containerRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => recomputeLines())
    observer.observe(root)
    return () => observer.disconnect()
  }, [containerRef, recomputeLines])

  return lines
}

export function MatchMediaThumb({
  item,
}: {
  item: { flagCode?: string; assetId?: string; alt?: string; label: string }
}): ReactNode {
  const host = useHost()
  if (item.flagCode) return <EbookFlagSvg code={item.flagCode} className="size-8 shrink-0" />
  if (!item.assetId) return null
  const src = host.resolveMediaUrl(item.assetId)
  const meta = host.resolveMediaMeta?.(item.assetId)
  const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
  const rawAlt = useMetaAlt ? meta!.alt! : (item.alt ?? meta?.alt ?? item.label)
  const aspectStyle =
    meta?.width && meta?.height ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` } : undefined
  if (src) {
    return (
      <img
        src={src}
        alt={stripInlineEmphasis(rawAlt)}
        decoding="async"
        data-media-slot={item.assetId}
        className="max-h-24 w-auto max-w-full rounded object-contain sm:max-h-32"
      />
    )
  }
  return (
    <div
      role="img"
      aria-label={stripInlineEmphasis(rawAlt)}
      lang={useMetaAlt ? host.translationLang : undefined}
      data-media-slot={item.assetId}
      style={aspectStyle}
      className="eb-image-placeholder flex max-h-24 min-h-14 w-24 items-center justify-center rounded border border-dashed border-border p-1.5 text-center text-xs sm:max-h-32 sm:w-32"
    >
      {renderInlineEmphasis(rawAlt)}
    </div>
  )
}

export function MatchLinesSvg({ lines }: { lines: readonly MatchLineCoord[] }): ReactNode {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
      {lines.map((line) => (
        <line
          key={line.key}
          x1={line.x1}
          y1={line.y1}
          x2={line.x2}
          y2={line.y2}
          data-match-line={line.kind}
          className={`kgiu-match-line kgiu-match-line-${line.kind}`}
          strokeWidth={line.kind === 'given' ? 2 : 2.4}
          strokeDasharray={line.kind === 'given' || line.kind === 'revealed' ? '5 4' : undefined}
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}
