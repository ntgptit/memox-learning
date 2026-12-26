import { CHART_PALETTE_SIZE } from '../schema/chart.ts'

export interface ChartScale {
  min: number
  max: number
  ticks: number[]
}

const MAX_INTERVALS = 7
const STEP_MULTIPLIERS = [1, 2, 5] as const

function roundTick(value: number): number {
  return Number.parseFloat(value.toFixed(10))
}

export function axisScale(axis: { min: number; max: number; step: number }): ChartScale {
  const count = Math.round((axis.max - axis.min) / axis.step)
  const ticks = Array.from({ length: count + 1 }, (_, idx) => roundTick(axis.min + idx * axis.step))
  return { min: axis.min, max: axis.max, ticks }
}

export function chartScale(values: readonly number[], axis?: { min: number; max: number; step: number }): ChartScale {
  if (axis !== undefined) return axisScale(axis)
  const dataMin = Math.min(0, ...values)
  const rawMax = Math.max(0, ...values)
  const dataMax = rawMax === dataMin ? dataMin + 1 : rawMax
  const range = dataMax - dataMin
  let exponent = Math.floor(Math.log10(range)) - 2
  for (;;) {
    for (const multiplier of STEP_MULTIPLIERS) {
      const step = multiplier * 10 ** exponent
      const low = Math.floor(roundTick(dataMin / step))
      const high = Math.ceil(roundTick(dataMax / step))
      if (high - low <= MAX_INTERVALS) {
        const ticks = Array.from({ length: high - low + 1 }, (_, idx) => roundTick((low + idx) * step))
        return { min: ticks[0] ?? 0, max: ticks.at(-1) ?? 1, ticks }
      }
    }
    exponent += 1
  }
}

const VALUE_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })

export function formatChartValue(value: number): string {
  return VALUE_FORMAT.format(value)
}

export { CHART_PALETTE_SIZE }

export function chartColour(index: number): string {
  return `var(--eb-chart-${String((index % CHART_PALETTE_SIZE) + 1)})`
}

/**
 * The print tones a book may set, each written out as the start of the var() that reads it: a name put together at run time is one
 * no search and no guard can find, and a palette that sets it would look like it sets a token nobody reads.
 */
const PRINT_BAR_TONES = ['var(--eb-chart-print-bar-1, ', 'var(--eb-chart-print-bar-2, ', 'var(--eb-chart-print-bar-3, ', 'var(--eb-chart-print-bar-4, '] as const
const PRINT_PIE_TONES = [
  'var(--eb-chart-print-pie-1, ',
  'var(--eb-chart-print-pie-2, ',
  'var(--eb-chart-print-pie-3, ',
  'var(--eb-chart-print-pie-4, ',
  'var(--eb-chart-print-pie-5, ',
  'var(--eb-chart-print-pie-6, ',
] as const

/** A bar of a printed chart: the tone the book sets for print, else the colour of the series. */
export function printBarColour(index: number): string {
  return `${PRINT_BAR_TONES[index % PRINT_BAR_TONES.length]!}${chartColour(index)})`
}

/** A slice of a printed pie chart: the tone the book sets for print, else the colour of the series. */
export function printPieColour(index: number): string {
  return `${PRINT_PIE_TONES[index % PRINT_PIE_TONES.length]!}${chartColour(index)})`
}

export function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0
  for (const char of text) width += /[ᄀ-ᇿ㄰-㆏가-힯　-鿿]/.test(char) ? fontSize : fontSize * 0.6
  return Math.ceil(width)
}

export interface PieSlice {
  index: number
  path: string
  full: boolean
}

export function pieSlices(values: readonly number[], cx: number, cy: number, radius: number): PieSlice[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  if (total <= 0) return []
  const slices: PieSlice[] = []
  let angle = -Math.PI / 2
  values.forEach((value, index) => {
    if (value <= 0) return
    const sweep = (value / total) * Math.PI * 2
    if (value === total) {
      slices.push({ index, path: '', full: true })
      return
    }
    const end = angle + sweep
    const x1 = cx + radius * Math.cos(angle)
    const y1 = cy + radius * Math.sin(angle)
    const x2 = cx + radius * Math.cos(end)
    const y2 = cy + radius * Math.sin(end)
    const large = sweep > Math.PI ? 1 : 0
    slices.push({
      index,
      full: false,
      path: `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`,
    })
    angle = end
  })
  return slices
}
