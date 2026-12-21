import type { ReactNode } from 'react'

import { chartColour, formatChartValue, pieSlices } from './chart-geometry.ts'
import { CHART_FONT, widestText, wrapCategoryLabel } from './chart-vertical-layout.ts'

const LINE = 14
const PAD = 4
const GAP = 14
const LABEL_GAP = 6
const HOLE_RATIO = 0.42

export interface PieLabelInput {
  label: string
  value: number
}

export interface PlacedPieLabel {
  index: number
  side: 'left' | 'right'
  lines: string[]
  x: number
  y: number
  leader: string
}

export interface PieLayout {
  width: number
  height: number
  cx: number
  cy: number
  radius: number
  hole: number
  labels: PlacedPieLabel[]
}

function sideBlocks(
  entries: Array<{ index: number; lines: string[]; want: number }>,
  height: number,
): Array<{ index: number; lines: string[]; top: number }> {
  const sorted = [...entries].sort((a, b) => a.want - b.want)
  const placed: Array<{ index: number; lines: string[]; top: number }> = []
  let cursor = 0
  for (const entry of sorted) {
    const size = entry.lines.length * LINE
    const top = Math.max(cursor, entry.want - size / 2)
    placed.push({ index: entry.index, lines: entry.lines, top })
    cursor = top + size + LABEL_GAP
  }
  const overflow = cursor - LABEL_GAP - height
  if (overflow > 0) {
    let limit = height
    for (let idx = placed.length - 1; idx >= 0; idx -= 1) {
      const block = placed[idx]!
      const size = block.lines.length * LINE
      block.top = Math.min(block.top, limit - size)
      limit = block.top - LABEL_GAP
    }
  }
  return placed
}

export function pieLayout(inputs: readonly PieLabelInput[], unit: string, { compact = false, fitWidth }: { compact?: boolean; fitWidth?: number }): PieLayout {
  const maxRadius = compact ? 48 : 64
  const minRadius = compact ? 34 : 40
  const total = inputs.reduce((sum, entry) => sum + Math.max(0, entry.value), 0)
  const naturalLabel = (limit: number) =>
    inputs.map((entry) => [...wrapCategoryLabel(entry.label, limit, 2), `${formatChartValue(entry.value)}${unit}`])
  let labelLimit = Math.max(48, widestText(inputs.map((entry) => entry.label), CHART_FONT))
  let radius = maxRadius
  let lines = naturalLabel(labelLimit)
  const widthFor = (r: number, all: string[][]) => 2 * (PAD + widestText(all.flat(), CHART_FONT) + GAP + r)
  if (fitWidth !== undefined) {
    while (widthFor(radius, lines) > fitWidth && radius > minRadius) radius -= 2
    while (widthFor(radius, lines) > fitWidth && labelLimit > CHART_FONT * 3) {
      labelLimit -= CHART_FONT
      lines = naturalLabel(labelLimit)
    }
  }
  const labelWidth = widestText(lines.flat(), CHART_FONT)
  const width = Math.ceil(2 * (PAD + labelWidth + GAP + radius))
  const cx = width / 2
  let angle = -Math.PI / 2
  const entries = inputs.map((entry, index) => {
    const sweep = total > 0 ? (Math.max(0, entry.value) / total) * Math.PI * 2 : 0
    const mid = angle + sweep / 2
    angle += sweep
    return { index, mid, lines: lines[index] ?? [entry.label], visible: entry.value > 0 }
  })
  const stackHeight = (side: 'left' | 'right') =>
    entries.filter((entry) => entry.visible && (Math.cos(entry.mid) >= 0 ? 'right' : 'left') === side).reduce((sum, entry) => sum + entry.lines.length * LINE + LABEL_GAP, 0)
  const height = Math.ceil(Math.max(radius * 2 + 16, stackHeight('left'), stackHeight('right')))
  const cy = height / 2
  const labels: PlacedPieLabel[] = []
  for (const side of ['left', 'right'] as const) {
    const own = entries.filter((entry) => entry.visible && (Math.cos(entry.mid) >= 0 ? 'right' : 'left') === side)
    const blocks = sideBlocks(
      own.map((entry) => ({ index: entry.index, lines: entry.lines, want: cy + (radius + 8) * Math.sin(entry.mid) })),
      height,
    )
    for (const block of blocks) {
      const entry = own.find((candidate) => candidate.index === block.index)!
      const anchorY = block.top + LINE / 2
      const edgeX = cx + (radius + 1) * Math.cos(entry.mid)
      const edgeY = cy + (radius + 1) * Math.sin(entry.mid)
      const elbowX = side === 'right' ? cx + radius + GAP / 2 : cx - radius - GAP / 2
      const textX = side === 'right' ? cx + radius + GAP : cx - radius - GAP
      labels.push({
        index: entry.index,
        side,
        lines: block.lines,
        x: textX,
        y: block.top + LINE - 3,
        leader: `M ${edgeX.toFixed(1)} ${edgeY.toFixed(1)} L ${elbowX.toFixed(1)} ${anchorY.toFixed(1)} L ${(textX + (side === 'right' ? -2 : 2)).toFixed(1)} ${anchorY.toFixed(1)}`,
      })
    }
  }
  return { width, height, cx, cy, radius, hole: Math.round(radius * HOLE_RATIO), labels }
}

export function LabelledPieChart({
  values,
  layout,
  svgProps,
  anchorPrefix,
  categoryIds,
}: {
  values: readonly number[]
  layout: PieLayout
  svgProps: Record<string, string | undefined>
  anchorPrefix?: string
  categoryIds?: readonly string[]
}): ReactNode {
  const { width, height, cx, cy, radius, hole } = layout
  return (
    <svg {...svgProps} data-chart-pie="labelled" viewBox={`0 0 ${String(width)} ${String(height)}`} width={width} height={height} className="mx-auto block max-w-none">
      {pieSlices(values, cx, cy, radius).map((slice) => {
        const fill = `var(--tr-pie-${String((slice.index % 6) + 1)}, ${chartColour(slice.index)})`
        return slice.full ? (
          <circle key={slice.index} data-chart-mark="slice" cx={cx} cy={cy} r={radius} fill={fill} stroke="var(--eb-paper)" strokeWidth={1.5} />
        ) : (
          <path key={slice.index} data-chart-mark="slice" d={slice.path} fill={fill} stroke="var(--eb-paper)" strokeWidth={1.5} />
        )
      })}
      <circle data-chart-hole="" cx={cx} cy={cy} r={hole} fill="var(--eb-paper)" stroke="var(--eb-paper)" strokeWidth={1.5} />
      {layout.labels.map((label) => {
        const categoryId = categoryIds?.[label.index]
        const anchorId = anchorPrefix && categoryId ? `${anchorPrefix}:${categoryId}` : undefined
        return (
          <g key={label.index} data-chart-label={label.index}>
            <path d={label.leader} fill="none" stroke="var(--eb-ink-muted)" strokeWidth={1} />
            <text
              data-evidence-anchor={anchorId}
              x={label.x}
              y={label.y}
              textAnchor={label.side === 'right' ? 'start' : 'end'}
              fontSize={CHART_FONT}
              fill="var(--eb-ink)"
            >
              {label.lines.map((line, idx) => (
                <tspan key={`${String(idx)}-${line}`} x={label.x} dy={idx === 0 ? 0 : LINE} fill={idx === label.lines.length - 1 ? 'var(--eb-ink-muted)' : undefined}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
