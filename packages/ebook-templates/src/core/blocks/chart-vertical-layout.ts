import { chartSeriesRender, type EbookBlock, type EbookChartSeries } from '../schema/index.ts'
import { chartScale, estimateTextWidth, formatChartValue, type ChartScale } from './chart-geometry.ts'
import { FIGURE_ASCENT, FIGURE_DESCENT, LABEL_HALO, placeValueLabels, type LabelBox, type LabelSpot, type PlacedValueLabel, type ValueLabelRequest } from './chart-labels.ts'

type ChartPayload = Extract<EbookBlock, { kind: 'chart' }>['payload']

export const CHART_FONT = 12
export const VALUE_FONT = 12
export const POINT_RADIUS = 3.5
const POINT_STROKE = 1.5
const PLOT_HEIGHT = 200
const COMPACT_PLOT_HEIGHT = 120
const COMPACT_LABEL_WIDTH = 72
const LABEL_LINE = 14
const BAR_MIN = 14

export interface PlottedSeries {
  series: EbookChartSeries
  colourIndex: number
}

export interface BarMark {
  key: string
  colourIndex: number
  x: number
  y: number
  width: number
  height: number
}

export interface LinePoint {
  key: string
  x: number
  y: number
  value: number
}

export interface LineMark {
  key: string
  colourIndex: number
  points: LinePoint[]
}

export interface AxisTick {
  value: number
  y: number
}

export interface CategoryLabel {
  key: string
  text: string
  lines: string[]
  x: number
  y: number
}

export interface VerticalChartLayout {
  width: number
  height: number
  top: number
  plotLeft: number
  plotRight: number
  primaryTicks: AxisTick[]
  secondaryTicks: AxisTick[] | null
  categories: CategoryLabel[]
  bars: BarMark[]
  lines: LineMark[]
  labels: PlacedValueLabel[]
  hiddenLabels: string[]
}

export function splitSeries(payload: ChartPayload): { bars: PlottedSeries[]; lines: PlottedSeries[] } {
  const bars: PlottedSeries[] = []
  const lines: PlottedSeries[] = []
  payload.series.forEach((series, colourIndex) => {
    if (chartSeriesRender(payload.chartType, series) === 'line') lines.push({ series, colourIndex })
    else bars.push({ series, colourIndex })
  })
  return { bars, lines }
}

export function widestText(texts: readonly string[], fontSize: number): number {
  return texts.reduce((widest, text) => Math.max(widest, estimateTextWidth(text, fontSize)), 0)
}

export function stackTotals(bars: readonly PlottedSeries[], count: number): number[] {
  return Array.from({ length: count }, (_, idx) => bars.reduce((sum, plotted) => sum + (plotted.series.values[idx] ?? 0), 0))
}

export interface BarSegment {
  plotted: PlottedSeries
  value: number
  base: number
  tip: number
}

export function barSegments(bars: readonly PlottedSeries[], catIdx: number, stacked: boolean): BarSegment[] {
  const segments: BarSegment[] = []
  for (const plotted of bars) {
    const value = plotted.series.values[catIdx] ?? 0
    const base = stacked ? (segments.at(-1)?.tip ?? 0) : 0
    segments.push({ plotted, value, base, tip: base + value })
  }
  return segments
}

function barLabelSpots(value: number, centre: number, yTop: number, yBottom: number, text: string, stacked: boolean, upright: boolean): LabelSpot[] {
  if (stacked) return [{ x: centre, y: (yTop + yBottom) / 2 + 4, anchor: 'middle', upright: false }]
  const length = estimateTextWidth(text, VALUE_FONT)
  const room = yBottom - yTop
  if (upright) {
    const outside: LabelSpot = { x: centre + 4, y: value < 0 ? yBottom + 4 : yTop - 4, anchor: value < 0 ? 'end' : 'start', upright: true }
    const within: LabelSpot = { x: centre + 4, y: value < 0 ? yBottom - 4 : yTop + 4, anchor: value < 0 ? 'start' : 'end', upright: true }
    return room >= length + 8 ? [outside, within] : [outside]
  }
  const outside: LabelSpot = { x: centre, y: value < 0 ? yBottom + 12 : yTop - 4, anchor: 'middle', upright: false }
  const within: LabelSpot = { x: centre, y: value < 0 ? yBottom - 5 : yTop + 13, anchor: 'middle', upright: false }
  return room >= 18 ? [outside, within] : [outside]
}

function lineLabelSpots(point: LinePoint, upper: boolean, inner: boolean, alone: boolean): LabelSpot[] {
  const reach = POINT_RADIUS + POINT_STROKE / 2 + 1
  const ascent = VALUE_FONT * FIGURE_ASCENT + LABEL_HALO
  const descent = VALUE_FONT * FIGURE_DESCENT + LABEL_HALO
  const row = ascent + descent
  const middleY = point.y + (ascent - descent) / 2
  const level = (y: number): LabelSpot => ({ x: point.x, y, anchor: 'middle', upright: false })
  const above = [0, 1].map((rows) => level(point.y - reach - descent - rows * row))
  const below = [0, 1].map((rows) => level(point.y + reach + ascent + rows * row))
  const sides: LabelSpot[] = [
    { x: point.x + reach + LABEL_HALO, y: middleY, anchor: 'start', upright: false },
    { x: point.x - reach - LABEL_HALO, y: middleY, anchor: 'end', upright: false },
  ]
  const [near, far] = upper ? [above, below] : [below, above]
  const ordered = inner ? [near[0]!, ...sides, ...near.slice(1)] : [...near, ...sides]
  return alone ? [...ordered, ...far] : ordered
}

function sideLabelGroupWidth(lines: readonly PlottedSeries[]): number {
  const widest = widestText(lines.flatMap((plotted) => plotted.series.values.map(formatChartValue)), VALUE_FONT)
  const side = POINT_RADIUS + POINT_STROKE / 2 + 1 + LABEL_HALO * 2
  return Math.ceil(side + widest + widest / 2 + LABEL_HALO * 2)
}

const BREAK_AFTER = /[/·,]/
const CJK = /[ᄀ-ᇿ㄰-㆏가-힯　-鿿]/

function lineFits(text: string, limit: number): boolean {
  return estimateTextWidth(text, CHART_FONT) <= limit
}

export function wrapCategoryLabel(text: string, limit: number, maxLines = 3, wordLimit = limit): string[] {
  if (lineFits(text, limit)) return [text]
  const words = text.split(' ').flatMap((word) => {
    const parts: string[] = []
    let current = ''
    for (const char of word) {
      current += char
      if (BREAK_AFTER.test(char)) {
        parts.push(current)
        current = ''
      }
    }
    if (current) parts.push(current)
    return parts.map((part, idx) => (idx === parts.length - 1 ? `${part} ` : part))
  })
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = `${line}${word}`
    if (line === '' || lineFits(candidate.trimEnd(), limit)) {
      line = candidate
      continue
    }
    lines.push(line.trimEnd())
    line = word
  }
  if (line.trim()) lines.push(line.trimEnd())
  const broken = lines.flatMap((entry) => {
    if (lineFits(entry, wordLimit) || !CJK.test(entry)) return [entry]
    const out: string[] = []
    let current = ''
    for (const char of entry) {
      if (current !== '' && !lineFits(`${current}${char}`, limit)) {
        out.push(current)
        current = char.trim()
      } else current += char
    }
    if (current) out.push(current)
    return out
  })
  if (broken.length <= maxLines) return broken
  return [...broken.slice(0, maxLines - 1), broken.slice(maxLines - 1).join('')]
}

function ticksOf(scale: ChartScale, y: (scale: ChartScale, value: number) => number): AxisTick[] {
  return scale.ticks.map((value) => ({ value, y: y(scale, value) }))
}

export interface VerticalLayoutOptions {
  compact?: boolean
  fitWidth?: number
  unitOnAxis?: boolean
}

export function verticalChartLayout(payload: ChartPayload, { compact = false, fitWidth, unitOnAxis = false }: VerticalLayoutOptions = {}): VerticalChartLayout {
  const plotHeight = compact ? COMPACT_PLOT_HEIGHT : PLOT_HEIGHT
  let categoryLines = payload.categories.map((category) => (compact ? wrapCategoryLabel(category.label, COMPACT_LABEL_WIDTH) : [category.label]))
  const { bars, lines } = splitSeries(payload)
  const count = payload.categories.length
  const stacked = payload.stacked === true
  const showValues = payload.showValues === true
  const primaryLines = lines.filter((plotted) => plotted.series.axis !== 'secondary')
  const secondaryLines = lines.filter((plotted) => plotted.series.axis === 'secondary')
  const primary = chartScale(
    [...(stacked ? stackTotals(bars, count) : bars.flatMap((plotted) => plotted.series.values)), ...primaryLines.flatMap((plotted) => plotted.series.values)],
    payload.axis,
  )
  const secondary = secondaryLines.length > 0 ? chartScale(secondaryLines.flatMap((plotted) => plotted.series.values)) : null
  const allValues = payload.series.flatMap((series) => series.values.map((value) => formatChartValue(value)))
  const valueWidth = showValues ? widestText(allValues, VALUE_FONT) + 6 : 0
  const barsInGroup = stacked ? Math.min(1, bars.length) : bars.length
  const barValueWidth = showValues ? widestText(bars.flatMap((plotted) => plotted.series.values.map(formatChartValue)), VALUE_FONT) + 6 : 0
  const upright = !stacked && barsInGroup > 1 && barValueWidth > BAR_MIN
  const barWidth = upright ? BAR_MIN : Math.max(BAR_MIN, valueWidth)
  const levelLabelWidth = upright ? widestText(lines.flatMap((plotted) => plotted.series.values.map(formatChartValue)), VALUE_FONT) + 6 : valueWidth
  const markWidth = Math.max(32, barsInGroup * barWidth + 12, levelLabelWidth + 8, showValues && lines.length > 1 ? sideLabelGroupWidth(lines) : 0)
  let groupWidth = Math.max(40, widestText(categoryLines.flat(), CHART_FONT) + 12, markWidth)
  const left = widestText(primary.ticks.map(formatChartValue), CHART_FONT) + 10
  const right = secondary ? widestText(secondary.ticks.map(formatChartValue), CHART_FONT) + 10 : 12
  if (fitWidth !== undefined && left + count * groupWidth + right > fitWidth) {
    groupWidth = Math.max(markWidth, Math.floor((fitWidth - left - right) / count))
    categoryLines = payload.categories.map((category) => wrapCategoryLabel(category.label, groupWidth - 6, 3, groupWidth))
  }
  const extraLines = Math.max(0, ...categoryLines.map((lines) => lines.length - 1))
  const top = 12 + (unitOnAxis ? 16 : 0) + (upright ? barValueWidth : showValues ? 16 : 0)
  const width = left + count * groupWidth + right
  const height = top + plotHeight + 26 + extraLines * LABEL_LINE
  const y = (scale: ChartScale, value: number) => top + plotHeight - ((value - scale.min) / (scale.max - scale.min)) * plotHeight
  const centre = (idx: number) => left + idx * groupWidth + groupWidth / 2

  const barMarks: BarMark[] = []
  const barRequests: ValueLabelRequest[] = []
  payload.categories.forEach((category, catIdx) => {
    const start = centre(catIdx) - (barsInGroup * barWidth) / 2
    barSegments(bars, catIdx, stacked).forEach(({ plotted, value, base, tip }, barIdx) => {
      const x = stacked ? start : start + barIdx * barWidth
      const yTop = y(primary, Math.max(base, tip))
      const yBottom = y(primary, Math.min(base, tip))
      const key = `${plotted.series.seriesId}:${category.categoryId}`
      barMarks.push({ key, colourIndex: plotted.colourIndex, x: x + 1, y: yTop, width: barWidth - 2, height: Math.max(0, yBottom - yTop) })
      const text = formatChartValue(value)
      barRequests.push({ key, text, spots: barLabelSpots(value, x + barWidth / 2, yTop, yBottom, text, stacked, upright) })
    })
  })

  const lineMarks: LineMark[] = lines.map((plotted) => {
    const scale = plotted.series.axis === 'secondary' && secondary ? secondary : primary
    return {
      key: plotted.series.seriesId,
      colourIndex: plotted.colourIndex,
      points: plotted.series.values.map((value, idx) => ({ key: `${plotted.series.seriesId}:${payload.categories[idx]?.categoryId ?? String(idx)}`, x: centre(idx), y: y(scale, value), value })),
    }
  })
  const lineRequests = payload.categories.flatMap((_category, catIdx) =>
    lineMarks
      .flatMap((mark) => {
        const point = mark.points[catIdx]
        return point ? [{ key: point.key, point }] : []
      })
      .sort((a, b) => a.point.y - b.point.y)
      .map(({ key, point }, rank, stack) => {
        const offset = rank - (stack.length - 1) / 2
        return { key, text: formatChartValue(point.value), offset, spots: lineLabelSpots(point, offset <= 0, Math.abs(offset) < 1, stack.length === 1) }
      })
      .sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset) || a.offset - b.offset)
      .map(({ key, text, spots }) => ({ key, text, spots })),
  )

  const categories = payload.categories.map((category, catIdx) => ({ key: category.categoryId, text: category.label, lines: categoryLines[catIdx] ?? [category.label], x: centre(catIdx), y: top + plotHeight + 18 }))
  const pointReach = POINT_RADIUS + POINT_STROKE / 2
  const obstacles: LabelBox[] = [
    ...lineMarks.flatMap((mark) =>
      mark.points.map((point) => ({ left: point.x - pointReach, right: point.x + pointReach, top: point.y - pointReach, bottom: point.y + pointReach })),
    ),
    ...categories.map((category) => {
      const half = widestText(category.lines, CHART_FONT) / 2
      return { left: category.x - half, right: category.x + half, top: category.y - CHART_FONT * 0.8, bottom: category.y + CHART_FONT * 0.25 + (category.lines.length - 1) * LABEL_LINE }
    }),
  ]
  const bounds: LabelBox = { left: left - 4, right: left + count * groupWidth + 4, top: 0, bottom: height }
  const placement = showValues ? placeValueLabels([...barRequests, ...lineRequests], obstacles, bounds, VALUE_FONT) : { placed: [], hidden: [] }

  return {
    width,
    height,
    top,
    plotLeft: left,
    plotRight: left + count * groupWidth,
    primaryTicks: ticksOf(primary, y),
    secondaryTicks: secondary ? ticksOf(secondary, y) : null,
    categories,
    bars: barMarks,
    lines: lineMarks,
    labels: placement.placed,
    hiddenLabels: placement.hidden,
  }
}
