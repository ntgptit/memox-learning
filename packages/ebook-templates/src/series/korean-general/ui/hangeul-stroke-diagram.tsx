import { useId, type ReactNode } from 'react'

import { HANGEUL_STROKE_DIAGRAMS } from '../model/hangeul-strokes.ts'

export function HangeulStrokeDiagram({ glyph }: { glyph: string }): ReactNode {
  const arrowId = useId()
  const spec = HANGEUL_STROKE_DIAGRAMS[glyph]
  if (!spec) return null
  const compact = spec.strokes.length >= 6
  const badgeRadius = compact ? 3.8 : 4.5
  const badgeFontSize = compact ? 5.6 : 6.4

  return (
    <span
      data-stroke-diagram={glyph}
      className="kg-paper relative inline-flex size-14 shrink-0 items-center justify-center rounded-lg border p-1 sm:size-16"
    >
      <svg aria-hidden="true" viewBox="0 0 64 64" className="size-full overflow-visible">
        <defs>
          <marker
            id={arrowId}
            viewBox="0 0 6 6"
            refX="4.5"
            refY="3"
            markerWidth="5.5"
            markerHeight="5.5"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M 0 0.6 L 5.6 3 L 0 5.4 Z" fill="var(--eb-accent)" />
          </marker>
        </defs>
        <g fill="none" stroke="var(--eb-ink)" strokeOpacity={0.14} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round">
          {spec.strokes.map((stroke, idx) => (
            <path key={`s-${idx}`} d={stroke.silhouette ?? stroke.d} />
          ))}
        </g>
        <g fill="none" stroke="var(--eb-accent)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          {spec.strokes.map((stroke, idx) => (
            <path key={`a-${idx}`} d={stroke.d} markerEnd={`url(#${arrowId})`} />
          ))}
        </g>
        <g>
          {spec.strokes.map((stroke, idx) => (
            <g key={`n-${idx}`}>
              <circle cx={stroke.labelX} cy={stroke.labelY} r={badgeRadius} fill="var(--eb-badge-bg)" />
              <text
                x={stroke.labelX}
                y={stroke.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--eb-badge-ink)"
                fontSize={badgeFontSize}
                fontWeight="700"
              >
                {idx + 1}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </span>
  )
}
