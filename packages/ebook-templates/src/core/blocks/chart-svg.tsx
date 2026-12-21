import type { ReactNode } from 'react'

import type { ChartPayload, ChartSvgA11yProps } from '../strategies/contracts.ts'
import { chartColour, chartScale, formatChartValue } from './chart-geometry.ts'
import { PointMarker, lineDash, pointShape } from './chart-marks.tsx'
import {
  CHART_FONT,
  POINT_RADIUS,
  VALUE_FONT,
  barSegments,
  stackTotals,
  widestText,
  wrapCategoryLabel,
  type VerticalChartLayout,
} from './chart-vertical-layout.ts'

const FONT = CHART_FONT
const HORIZONTAL_PLOT = 240
const COMPACT_HORIZONTAL_PLOT = 140
const MIN_HORIZONTAL_PLOT = 96
const LABEL_LINE = 14
const MAX_SCALE_UP = 1.5

interface ValueLabelProps {
  labelKey?: string
  x: number
  y: number
  text: string
  anchor?: 'middle' | 'start' | 'end'
  upright?: boolean
}

export function ValueLabel({ labelKey, x, y, text, anchor = 'middle', upright = false }: ValueLabelProps): ReactNode {
  return (
    <text
      data-chart-value=""
      data-chart-key={labelKey}
      x={x}
      y={y}
      transform={upright ? `rotate(-90 ${String(x)} ${String(y)})` : undefined}
      textAnchor={anchor}
      fontSize={VALUE_FONT}
      fill="var(--eb-ink)"
      stroke="var(--eb-paper)"
      strokeWidth={3}
      paintOrder="stroke"
    >
      {text}
    </text>
  )
}

function svgSizeStyle(width: number, compact = false) {
  return {
    minWidth: compact ? '0px' : `${String(width)}px`,
    maxWidth: `calc(${String(width)}px * var(--eb-chart-max-scale, ${String(MAX_SCALE_UP)}))`,
  }
}

export function VerticalChart({
  layout,
  svgProps,
  compact,
  print,
  unit,
  anchorPrefix,
}: {
  layout: VerticalChartLayout
  svgProps: ChartSvgA11yProps
  compact?: boolean
  print: boolean
  unit?: string
  anchorPrefix?: string
}): ReactNode {
  const { width, height, plotLeft, plotRight } = layout
  return (
    <svg {...svgProps} viewBox={`0 0 ${String(width)} ${String(height)}`} width="100%" style={svgSizeStyle(width, compact)} className="block h-auto">
      {unit !== undefined ? (
        <text data-chart-unit="" x={0} y={12} textAnchor="start" fontSize={FONT} fill="var(--eb-ink-muted)">
          {`(${unit})`}
        </text>
      ) : null}
      <g data-chart-axis="primary">
        {layout.primaryTicks.map((tick) => (
          <g key={tick.value}>
            <line x1={plotLeft} x2={plotRight} y1={tick.y} y2={tick.y} stroke="var(--eb-paper-edge)" strokeWidth={tick.value === 0 ? 1.5 : 1} />
            <text x={plotLeft - 6} y={tick.y + 4} textAnchor="end" fontSize={FONT} fill="var(--eb-ink-muted)">
              {formatChartValue(tick.value)}
            </text>
          </g>
        ))}
      </g>
      {layout.secondaryTicks ? (
        <g data-chart-axis="secondary">
          {layout.secondaryTicks.map((tick) => (
            <text key={tick.value} x={plotRight + 6} y={tick.y + 4} textAnchor="start" fontSize={FONT} fill="var(--eb-ink-muted)">
              {formatChartValue(tick.value)}
            </text>
          ))}
        </g>
      ) : null}
      {layout.bars.map((bar) => (
        <rect
          key={bar.key}
          data-chart-mark="bar"
          data-chart-series={bar.colourIndex}
          x={bar.x}
          y={bar.y}
          width={bar.width}
          height={bar.height}
          fill={print ? `var(--tr-bar-${String((bar.colourIndex % 4) + 1)}, ${chartColour(bar.colourIndex)})` : chartColour(bar.colourIndex)}
          stroke={print ? 'var(--eb-chart-edge, var(--eb-ink))' : undefined}
          strokeWidth={print ? 1 : undefined}
        />
      ))}
      {layout.categories.map((category) => (
        <text
          key={category.key}
          data-evidence-anchor={anchorPrefix ? `${anchorPrefix}:${category.key}` : undefined}
          x={category.x}
          y={category.y}
          textAnchor="middle"
          fontSize={FONT}
          fill="var(--eb-ink)"
        >
          {category.lines.length > 1
            ? category.lines.map((line, idx) => (
                <tspan key={line} x={category.x} dy={idx === 0 ? 0 : 14}>
                  {line}
                </tspan>
              ))
            : category.text}
        </text>
      ))}
      {layout.lines.map((line) => {
        const colour = chartColour(line.colourIndex)
        return (
          <g key={line.key} data-chart-series={line.colourIndex}>
            <polyline
              data-chart-mark="line"
              points={line.points.map((point) => `${String(point.x)},${String(point.y)}`).join(' ')}
              fill="none"
              stroke={colour}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeDasharray={lineDash(line.colourIndex, layout.lines.length, print)}
            />
            {line.points.map((point) => (
              <PointMarker
                key={point.key}
                dataKey={point.key}
                shape={pointShape(line.colourIndex, print)}
                x={point.x}
                y={point.y}
                r={POINT_RADIUS}
                fill={colour}
                stroke={print ? 'var(--eb-chart-edge, var(--eb-ink))' : 'var(--eb-paper)'}
                strokeWidth={print ? 1 : 1.5}
              />
            ))}
          </g>
        )
      })}
      {layout.labels.map((label) => (
        <ValueLabel key={label.key} labelKey={label.key} x={label.x} y={label.y} text={label.text} anchor={label.anchor} upright={label.upright} />
      ))}
    </svg>
  )
}

export function HorizontalChart({
  payload,
  svgProps,
  compact,
  print,
  fitWidth,
  anchorPrefix,
}: {
  payload: ChartPayload
  svgProps: ChartSvgA11yProps
  compact?: boolean
  print: boolean
  fitWidth?: number
  anchorPrefix?: string
}): ReactNode {
  const naturalPlot = compact ? COMPACT_HORIZONTAL_PLOT : HORIZONTAL_PLOT
  const bars = payload.series.map((series, colourIndex) => ({ series, colourIndex }))
  const count = payload.categories.length
  const stacked = payload.stacked === true
  const showValues = payload.showValues === true
  const scale = chartScale(stacked ? stackTotals(bars, count) : bars.flatMap((plotted) => plotted.series.values), payload.axis)
  const valueWidth = showValues ? widestText(payload.series.flatMap((series) => series.values.map(formatChartValue)), VALUE_FONT) + 8 : 8
  const hasNegativeLabel = showValues && !stacked && bars.some((plotted) => plotted.series.values.some((value) => value < 0))
  const extra = hasNegativeLabel ? valueWidth : 0
  const oneLine = widestText(payload.categories.map((category) => category.label), FONT) + 12
  const labelRoom = fitWidth === undefined ? oneLine : fitWidth - MIN_HORIZONTAL_PLOT - valueWidth - extra
  const labelLines = payload.categories.map((category) => (oneLine > labelRoom ? wrapCategoryLabel(category.label, labelRoom - 12, 2) : [category.label]))
  const labelEnd = widestText(labelLines.flat(), FONT) + 12
  const left = labelEnd + extra
  const plot = fitWidth !== undefined && left + naturalPlot + valueWidth > fitWidth ? Math.max(MIN_HORIZONTAL_PLOT, fitWidth - left - valueWidth) : naturalPlot
  const barHeight = stacked ? 16 : Math.max(8, Math.min(16, Math.floor(20 / bars.length)))
  const maxLines = Math.max(1, ...labelLines.map((lines) => lines.length))
  const rowHeight = Math.max((stacked ? barHeight : barHeight * bars.length) + 10, maxLines * LABEL_LINE + 6)
  const top = 6
  const width = left + plot + valueWidth
  const height = top + count * rowHeight + 24
  const x = (value: number) => left + ((value - scale.min) / (scale.max - scale.min)) * plot

  return (
    <svg {...svgProps} viewBox={`0 0 ${String(width)} ${String(height)}`} width="100%" style={svgSizeStyle(width, compact)} className="block h-auto">
      <g data-chart-axis="primary">
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line x1={x(tick)} x2={x(tick)} y1={top} y2={top + count * rowHeight} stroke="var(--eb-paper-edge)" strokeWidth={tick === 0 ? 1.5 : 1} />
            <text x={x(tick)} y={top + count * rowHeight + 16} textAnchor="middle" fontSize={FONT} fill="var(--eb-ink-muted)">
              {formatChartValue(tick)}
            </text>
          </g>
        ))}
      </g>
      {payload.categories.map((category, catIdx) => {
        const rowTop = top + catIdx * rowHeight + 5
        return (
          <g key={category.categoryId}>
            <text
              data-evidence-anchor={anchorPrefix ? `${anchorPrefix}:${category.categoryId}` : undefined}
              x={labelEnd - 8}
              y={top + catIdx * rowHeight + rowHeight / 2 + 4 - ((labelLines[catIdx]?.length ?? 1) - 1) * (LABEL_LINE / 2)}
              textAnchor="end"
              fontSize={FONT}
              fill="var(--eb-ink)"
            >
              {(labelLines[catIdx] ?? [category.label]).map((line, lineIdx) => (
                <tspan key={lineIdx} x={labelEnd - 8} dy={lineIdx === 0 ? 0 : LABEL_LINE}>
                  {line}
                </tspan>
              ))}
            </text>
            {barSegments(bars, catIdx, stacked).map(({ plotted, value, base, tip }, barIdx) => {
              const yBar = stacked ? rowTop : rowTop + barIdx * barHeight
              const xStart = x(Math.min(base, tip))
              const xEnd = x(Math.max(base, tip))
              return (
                <g key={plotted.series.seriesId}>
                  <rect
                    data-chart-mark="bar"
                    data-chart-series={plotted.colourIndex}
                    x={xStart}
                    y={yBar + 1}
                    width={Math.max(0, xEnd - xStart)}
                    height={barHeight - 2}
                    fill={print ? `var(--tr-bar-${String((plotted.colourIndex % 4) + 1)}, ${chartColour(plotted.colourIndex)})` : chartColour(plotted.colourIndex)}
                    stroke={print ? 'var(--eb-chart-edge, var(--eb-ink))' : undefined}
                    strokeWidth={print ? 1 : undefined}
                  />
                  {showValues ? (
                    <ValueLabel
                      x={stacked ? (xStart + xEnd) / 2 : value < 0 ? xStart - 4 : xEnd + 4}
                      y={yBar + barHeight / 2 + 4}
                      text={formatChartValue(value)}
                      anchor={stacked ? 'middle' : value < 0 ? 'end' : 'start'}
                    />
                  ) : null}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

export { PieChart, PieLegend, SeriesLegend } from './chart-legend.tsx'
