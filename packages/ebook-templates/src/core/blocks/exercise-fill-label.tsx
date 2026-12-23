import type { ReactNode } from 'react'

import { hasInlineUnderline, renderInlineEmphasis, renderInlineEmphasisWithTargetLabel } from '../primitives/index.ts'
import type { ExerciseFillSegment } from '../schema/index.ts'

export interface MovedBlankLabel {
  readonly label: string
  readonly placement: 'sentence' | 'target'
}

export function resolveMovedLabels(segments: readonly ExerciseFillSegment[]): ReadonlyMap<number, MovedBlankLabel> {
  const byTextIdx = new Map<number, MovedBlankLabel>()
  segments.forEach((seg, idx) => {
    const prev = idx > 0 ? segments[idx - 1] : undefined
    if (seg.kind === 'text' || seg.label === undefined || prev?.kind !== 'text') return
    if (seg.labelPlacement === 'sentence' || (seg.labelPlacement === 'target' && hasInlineUnderline(prev.text))) {
      byTextIdx.set(idx - 1, { label: seg.label, placement: seg.labelPlacement })
    }
  })
  return byTextIdx
}

export function renderTextWithMovedLabel(text: string, moved: MovedBlankLabel | undefined): ReactNode {
  if (moved === undefined) return renderInlineEmphasis(text)
  const isTarget = moved.placement === 'target'
  const labelNode = (
    <span
      data-segment-label={moved.placement}
      className={`eb-accent-ink font-bold ${isTarget ? 'whitespace-nowrap text-[0.9em]' : 'mr-1 text-sm'}`}
    >
      {renderInlineEmphasis(moved.label)}
    </span>
  )
  if (isTarget) return renderInlineEmphasisWithTargetLabel(text, <>{labelNode}{'\u2060'}</>)
  return (
    <>
      {labelNode}
      {text.length > 0 ? renderInlineEmphasis(text) : null}
    </>
  )
}
