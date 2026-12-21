import { useId, type ReactNode } from 'react'

export interface HangeulStrokePath {
  readonly d: string
  readonly silhouette?: string
  readonly labelX: number
  readonly labelY: number
}

export interface HangeulStrokeSpec {
  readonly strokes: readonly HangeulStrokePath[]
}

export const HANGEUL_STROKE_DIAGRAMS: Readonly<Record<string, HangeulStrokeSpec>> = {
  'ㅏ': {
    strokes: [
      { d: 'M 24 10 L 24 54', labelX: 15, labelY: 13 },
      { d: 'M 24 32 L 48 32', labelX: 36, labelY: 23 },
    ],
  },
  'ㅑ': {
    strokes: [
      { d: 'M 24 10 L 24 54', labelX: 15, labelY: 13 },
      { d: 'M 24 24 L 48 24', labelX: 36, labelY: 15 },
      { d: 'M 24 40 L 48 40', labelX: 36, labelY: 49 },
    ],
  },
  'ㅓ': {
    strokes: [
      { d: 'M 16 32 L 40 32', labelX: 16, labelY: 22 },
      { d: 'M 40 10 L 40 54', labelX: 49, labelY: 13 },
    ],
  },
  'ㅕ': {
    strokes: [
      { d: 'M 16 24 L 40 24', labelX: 16, labelY: 15 },
      { d: 'M 16 40 L 40 40', labelX: 16, labelY: 49 },
      { d: 'M 40 10 L 40 54', labelX: 49, labelY: 13 },
    ],
  },
  'ㅗ': {
    strokes: [
      { d: 'M 32 14 L 32 38', labelX: 42, labelY: 16 },
      { d: 'M 10 38 L 54 38', labelX: 13, labelY: 49 },
    ],
  },
  'ㅛ': {
    strokes: [
      { d: 'M 23 14 L 23 38', labelX: 14, labelY: 16 },
      { d: 'M 41 14 L 41 38', labelX: 50, labelY: 16 },
      { d: 'M 10 38 L 54 38', labelX: 13, labelY: 49 },
    ],
  },
  'ㅜ': {
    strokes: [
      { d: 'M 10 24 L 54 24', labelX: 13, labelY: 14 },
      { d: 'M 32 24 L 32 50', labelX: 42, labelY: 39 },
    ],
  },
  'ㅠ': {
    strokes: [
      { d: 'M 10 24 L 54 24', labelX: 13, labelY: 14 },
      { d: 'M 23 24 L 23 50', labelX: 14, labelY: 41 },
      { d: 'M 41 24 L 41 50', labelX: 50, labelY: 41 },
    ],
  },
  'ㅡ': {
    strokes: [{ d: 'M 10 32 L 54 32', labelX: 14, labelY: 21 }],
  },
  'ㅣ': {
    strokes: [{ d: 'M 32 10 L 32 54', labelX: 42, labelY: 14 }],
  },
  'ㅐ': {
    strokes: [
      { d: 'M 20 12 L 20 52', labelX: 11, labelY: 14 },
      { d: 'M 20 32 L 42 32', labelX: 31, labelY: 23 },
      { d: 'M 42 12 L 42 52', labelX: 52, labelY: 14 },
    ],
  },
  'ㅒ': {
    strokes: [
      { d: 'M 20 12 L 20 52', labelX: 11, labelY: 14 },
      { d: 'M 20 25 L 42 25', labelX: 31, labelY: 16 },
      { d: 'M 20 39 L 42 39', labelX: 31, labelY: 48 },
      { d: 'M 42 12 L 42 52', labelX: 52, labelY: 14 },
    ],
  },
  'ㅔ': {
    strokes: [
      { d: 'M 14 32 L 32 32', labelX: 14, labelY: 22 },
      { d: 'M 32 12 L 32 52', labelX: 23, labelY: 14 },
      { d: 'M 46 12 L 46 52', labelX: 55, labelY: 14 },
    ],
  },
  'ㅖ': {
    strokes: [
      { d: 'M 12 25 L 31 25', labelX: 11, labelY: 16 },
      { d: 'M 12 39 L 31 39', labelX: 11, labelY: 48 },
      { d: 'M 31 12 L 31 52', labelX: 39, labelY: 13 },
      { d: 'M 46 12 L 46 52', labelX: 55, labelY: 13 },
    ],
  },
  'ㅘ': {
    strokes: [
      { d: 'M 22 20 L 22 40', labelX: 13, labelY: 20 },
      { d: 'M 8 40 L 36 40', labelX: 11, labelY: 50 },
      { d: 'M 42 12 L 42 52', labelX: 34, labelY: 13 },
      { d: 'M 42 32 L 56 32', labelX: 53, labelY: 22 },
    ],
  },
  'ㅙ': {
    strokes: [
      { d: 'M 19 20 L 19 40', labelX: 11, labelY: 20 },
      { d: 'M 7 40 L 31 40', labelX: 10, labelY: 50 },
      { d: 'M 37 12 L 37 52', labelX: 30, labelY: 12 },
      { d: 'M 37 32 L 51 32', labelX: 44, labelY: 23 },
      { d: 'M 51 12 L 51 52', labelX: 58, labelY: 12 },
    ],
  },
  'ㅚ': {
    strokes: [
      { d: 'M 23 20 L 23 40', labelX: 14, labelY: 20 },
      { d: 'M 9 40 L 37 40', labelX: 12, labelY: 50 },
      { d: 'M 46 12 L 46 52', labelX: 55, labelY: 14 },
    ],
  },
  'ㅝ': {
    strokes: [
      { d: 'M 8 24 L 36 24', labelX: 11, labelY: 14 },
      { d: 'M 22 24 L 22 48', labelX: 13, labelY: 40 },
      { d: 'M 32 34 L 46 34', labelX: 35, labelY: 45 },
      { d: 'M 46 12 L 46 52', labelX: 55, labelY: 14 },
    ],
  },
  'ㅞ': {
    strokes: [
      { d: 'M 7 24 L 31 24', labelX: 10, labelY: 14 },
      { d: 'M 19 24 L 19 48', labelX: 11, labelY: 40 },
      { d: 'M 28 34 L 41 34', labelX: 31, labelY: 45 },
      { d: 'M 41 12 L 41 52', labelX: 35, labelY: 12 },
      { d: 'M 52 12 L 52 52', labelX: 58, labelY: 12 },
    ],
  },
  'ㅟ': {
    strokes: [
      { d: 'M 9 24 L 37 24', labelX: 12, labelY: 14 },
      { d: 'M 23 24 L 23 48', labelX: 14, labelY: 40 },
      { d: 'M 46 12 L 46 52', labelX: 55, labelY: 14 },
    ],
  },
  'ㅢ': {
    strokes: [
      { d: 'M 9 38 L 37 38', labelX: 13, labelY: 28 },
      { d: 'M 46 12 L 46 52', labelX: 55, labelY: 14 },
    ],
  },
  'ㄱ': {
    strokes: [{ d: 'M 16 18 L 48 18 L 48 48', labelX: 16, labelY: 9 }],
  },
  'ㄴ': {
    strokes: [{ d: 'M 16 16 L 16 46 L 48 46', labelX: 8, labelY: 16 }],
  },
  'ㄷ': {
    strokes: [
      { d: 'M 16 16 L 48 16', labelX: 26, labelY: 8 },
      { d: 'M 16 16 L 16 46 L 48 46', labelX: 8, labelY: 28 },
    ],
  },
  'ㄹ': {
    strokes: [
      { d: 'M 16 14 L 48 14 L 48 30', labelX: 16, labelY: 7 },
      { d: 'M 16 30 L 48 30', labelX: 28, labelY: 23 },
      { d: 'M 16 30 L 16 48 L 48 48', labelX: 8, labelY: 40 },
    ],
  },
  'ㅁ': {
    strokes: [
      { d: 'M 16 16 L 16 48', labelX: 8, labelY: 24 },
      { d: 'M 16 16 L 48 16 L 48 48', labelX: 32, labelY: 8 },
      { d: 'M 16 48 L 48 48', labelX: 32, labelY: 56 },
    ],
  },
  'ㅂ': {
    strokes: [
      { d: 'M 16 14 L 16 50', labelX: 8, labelY: 18 },
      { d: 'M 48 14 L 48 50', labelX: 56, labelY: 18 },
      { d: 'M 16 32 L 48 32', labelX: 32, labelY: 23 },
      { d: 'M 16 50 L 48 50', labelX: 32, labelY: 57 },
    ],
  },
  'ㅅ': {
    strokes: [
      { d: 'M 33 14 Q 30 34 14 50', labelX: 24, labelY: 13 },
      { d: 'M 31 28 Q 40 39 50 50', labelX: 45, labelY: 31 },
    ],
  },
  'ㅇ': {
    strokes: [
      {
        d: 'M 32 14 A 18 18 0 1 0 37 14.8',
        silhouette: 'M 32 14 A 18 18 0 1 0 31.99 14 Z',
        labelX: 32,
        labelY: 7,
      },
    ],
  },
  'ㅈ': {
    strokes: [
      { d: 'M 14 18 L 50 18', labelX: 16, labelY: 9 },
      { d: 'M 32 18 Q 27 36 14 50', labelX: 18, labelY: 32 },
      { d: 'M 30 30 Q 40 41 50 50', labelX: 48, labelY: 34 },
    ],
  },
  'ㅊ': {
    strokes: [
      { d: 'M 32 10 L 32 17', labelX: 42, labelY: 11 },
      { d: 'M 14 22 L 50 22', labelX: 13, labelY: 14 },
      { d: 'M 32 22 Q 26 38 14 52', labelX: 18, labelY: 36 },
      { d: 'M 30 34 Q 40 43 50 52', labelX: 48, labelY: 36 },
    ],
  },
  'ㅋ': {
    strokes: [
      { d: 'M 16 16 L 48 16 L 48 48', labelX: 20, labelY: 8 },
      { d: 'M 16 32 L 48 32', labelX: 20, labelY: 24 },
    ],
  },
  'ㅌ': {
    strokes: [
      { d: 'M 16 16 L 48 16', labelX: 26, labelY: 8 },
      { d: 'M 16 32 L 46 32', labelX: 30, labelY: 24 },
      { d: 'M 16 16 L 16 48 L 48 48', labelX: 8, labelY: 36 },
    ],
  },
  'ㅍ': {
    strokes: [
      { d: 'M 14 16 L 50 16', labelX: 16, labelY: 8 },
      { d: 'M 24 16 L 24 48', labelX: 15, labelY: 32 },
      { d: 'M 40 16 L 40 48', labelX: 49, labelY: 32 },
      { d: 'M 14 48 L 50 48', labelX: 32, labelY: 57 },
    ],
  },
  'ㅎ': {
    strokes: [
      { d: 'M 32 10 L 32 16', labelX: 42, labelY: 11 },
      { d: 'M 14 21 L 50 21', labelX: 13, labelY: 14 },
      {
        d: 'M 32 29 A 11.5 11.5 0 1 0 36 29.8',
        silhouette: 'M 32 29 A 11.5 11.5 0 1 0 31.99 29 Z',
        labelX: 14,
        labelY: 41,
      },
    ],
  },
  'ㄲ': {
    strokes: [
      { d: 'M 10 18 L 28 18 L 28 48', labelX: 14, labelY: 9 },
      { d: 'M 36 18 L 54 18 L 54 48', labelX: 40, labelY: 9 },
    ],
  },
  'ㄸ': {
    strokes: [
      { d: 'M 10 18 L 29 18', labelX: 18, labelY: 9 },
      { d: 'M 10 18 L 10 48 L 29 48', labelX: 6, labelY: 36 },
      { d: 'M 36 18 L 55 18', labelX: 44, labelY: 9 },
      { d: 'M 36 18 L 36 48 L 55 48', labelX: 44, labelY: 56 },
    ],
  },
  'ㅃ': {
    strokes: [
      { d: 'M 10 16 L 10 48', labelX: 6, labelY: 22 },
      { d: 'M 27 16 L 27 48', labelX: 23, labelY: 10 },
      { d: 'M 10 32 L 27 32', labelX: 18, labelY: 25 },
      { d: 'M 10 48 L 27 48', labelX: 18, labelY: 56 },
      { d: 'M 37 16 L 37 48', labelX: 41, labelY: 10 },
      { d: 'M 54 16 L 54 48', labelX: 58, labelY: 22 },
      { d: 'M 37 32 L 54 32', labelX: 46, labelY: 25 },
      { d: 'M 37 48 L 54 48', labelX: 46, labelY: 56 },
    ],
  },
  'ㅆ': {
    strokes: [
      { d: 'M 21 16 Q 18 34 9 48', labelX: 13, labelY: 16 },
      { d: 'M 19 30 Q 24 39 29 48', labelX: 26, labelY: 28 },
      { d: 'M 45 16 Q 42 34 33 48', labelX: 38, labelY: 16 },
      { d: 'M 43 30 Q 48 39 55 48', labelX: 54, labelY: 30 },
    ],
  },
  'ㅉ': {
    strokes: [
      { d: 'M 9 18 L 29 18', labelX: 15, labelY: 10 },
      { d: 'M 19 18 Q 16 35 9 48', labelX: 8, labelY: 32 },
      { d: 'M 18 31 Q 24 40 29 48', labelX: 26, labelY: 33 },
      { d: 'M 35 18 L 55 18', labelX: 45, labelY: 10 },
      { d: 'M 45 18 Q 42 35 35 48', labelX: 38, labelY: 33 },
      { d: 'M 44 31 Q 50 40 55 48', labelX: 56, labelY: 33 },
    ],
  },
}

export const HANGEUL_JAMO_LIST: readonly string[] = Object.keys(HANGEUL_STROKE_DIAGRAMS)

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
