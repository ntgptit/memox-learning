import { z } from 'zod'

import { scopedIdSchema } from './ids.ts'

export const CHART_TYPES = ['bar', 'bar-horizontal', 'line', 'pie', 'bar-line'] as const
export type EbookChartType = (typeof CHART_TYPES)[number]

const MAX_CHART_CATEGORIES = 40
export const CHART_PALETTE_SIZE = 8
const MAX_CHART_SERIES = CHART_PALETTE_SIZE

export const chartCategorySchema = z.object({
  categoryId: scopedIdSchema,
  label: z.string().trim().min(1),
})

export const chartSeriesSchema = z.object({
  seriesId: scopedIdSchema,
  label: z.string().trim().min(1),
  values: z.array(z.number()).min(1).max(MAX_CHART_CATEGORIES),
  render: z.enum(['bar', 'line']).optional(),
  axis: z.enum(['primary', 'secondary']).optional(),
})

export type EbookChartSeries = z.infer<typeof chartSeriesSchema>

export function chartSeriesRender(chartType: EbookChartType, series: Pick<EbookChartSeries, 'render'>): 'bar' | 'line' | 'slice' {
  if (chartType === 'pie') return 'slice'
  if (chartType === 'line') return 'line'
  if (chartType === 'bar-line') return series.render ?? 'bar'
  return 'bar'
}

interface ChartPayloadShape {
  chartType: EbookChartType
  stacked?: boolean
  categories: ReadonlyArray<{ categoryId: string }>
  series: ReadonlyArray<EbookChartSeries>
}

function refineChartIds(payload: ChartPayloadShape, ctx: z.RefinementCtx): void {
  const seenCategories = new Set<string>()
  payload.categories.forEach((category, idx) => {
    const path = ['categories', idx, 'categoryId']
    if (category.categoryId.includes(':')) ctx.addIssue({ code: 'custom', path, message: 'categoryId cannot use ":"' })
    else if (seenCategories.has(category.categoryId)) ctx.addIssue({ code: 'custom', path, message: `duplicate categoryId "${category.categoryId}"` })
    seenCategories.add(category.categoryId)
  })
  const seenSeries = new Set<string>()
  payload.series.forEach((series, idx) => {
    const path = ['series', idx, 'seriesId']
    if (series.seriesId.includes(':')) ctx.addIssue({ code: 'custom', path, message: 'seriesId cannot use ":"' })
    else if (seenSeries.has(series.seriesId)) ctx.addIssue({ code: 'custom', path, message: `duplicate seriesId "${series.seriesId}"` })
    seenSeries.add(series.seriesId)
  })
}

function refineChartShape(payload: ChartPayloadShape, ctx: z.RefinementCtx): void {
  const { chartType } = payload
  const isPie = chartType === 'pie'
  if (isPie && payload.series.length !== 1) {
    ctx.addIssue({ code: 'custom', path: ['series'], message: 'a pie chart has exactly one series' })
  }
  if (isPie && payload.categories.length > CHART_PALETTE_SIZE) {
    ctx.addIssue({ code: 'custom', path: ['categories'], message: `a pie chart has at most ${String(CHART_PALETTE_SIZE)} slices` })
  }
  if (payload.stacked === true && (isPie || chartType === 'line')) {
    ctx.addIssue({ code: 'custom', path: ['stacked'], message: 'only bar charts can stack' })
  }
  payload.series.forEach((series, idx) => {
    if (series.values.length !== payload.categories.length) {
      ctx.addIssue({ code: 'custom', path: ['series', idx, 'values'], message: `series has ${String(series.values.length)} values for ${String(payload.categories.length)} categories` })
    }
    if (chartType !== 'bar-line' && series.render !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['series', idx, 'render'], message: 'render is only for a bar-line chart' })
    }
    if (chartType !== 'bar-line' && series.axis !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['series', idx, 'axis'], message: 'axis is only for a bar-line chart' })
    } else if (series.axis === 'secondary' && chartSeriesRender(chartType, series) !== 'line') {
      ctx.addIssue({ code: 'custom', path: ['series', idx, 'axis'], message: 'only a line series can use the secondary axis' })
    }
    const stackedBar = payload.stacked === true && chartSeriesRender(chartType, series) === 'bar'
    if ((isPie || stackedBar) && series.values.some((value) => value < 0)) {
      ctx.addIssue({ code: 'custom', path: ['series', idx, 'values'], message: 'pie and stacked values cannot be negative' })
    } else if (isPie && series.values.every((value) => value === 0)) {
      ctx.addIssue({ code: 'custom', path: ['series', idx, 'values'], message: 'a pie chart needs a value above zero' })
    }
  })
  if (chartType === 'bar-line') {
    const renders = new Set(payload.series.map((series) => chartSeriesRender(chartType, series)))
    if (!renders.has('bar') || !renders.has('line')) {
      ctx.addIssue({ code: 'custom', path: ['series'], message: 'a bar-line chart needs a bar series and a line series' })
    }
  }
}

export const chartAxisSchema = z
  .object({
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
  })
  .strict()

export type EbookChartAxis = z.infer<typeof chartAxisSchema>

function refineChartAxis(payload: { chartType: EbookChartType; stacked?: boolean; series: ReadonlyArray<EbookChartSeries>; axis?: EbookChartAxis }, ctx: z.RefinementCtx): void {
  const { axis } = payload
  if (axis === undefined) return
  if (payload.chartType === 'pie') {
    ctx.addIssue({ code: 'custom', path: ['axis'], message: 'a pie chart has no axis' })
    return
  }
  if (axis.max <= axis.min) {
    ctx.addIssue({ code: 'custom', path: ['axis', 'max'], message: 'axis max must be above axis min' })
    return
  }
  const intervals = (axis.max - axis.min) / axis.step
  if (Math.abs(intervals - Math.round(intervals)) > 1e-9 || Math.round(intervals) > 12) {
    ctx.addIssue({ code: 'custom', path: ['axis', 'step'], message: 'axis step must divide max - min into at most 12 intervals' })
  }
  const primary = payload.series.filter((series) => series.axis !== 'secondary')
  const values = payload.stacked === true ? [] : primary.flatMap((series) => series.values)
  if (values.some((value) => value < axis.min || value > axis.max)) {
    ctx.addIssue({ code: 'custom', path: ['axis'], message: 'every value of the primary axis must lie within axis min and max' })
  }
}

export const chartPayloadSchema = z
  .object({
    chartType: z.enum(CHART_TYPES),
    title: z.string().trim().min(1).optional(),
    unit: z.string().trim().min(1).max(24).optional(),
    categories: z.array(chartCategorySchema).min(1).max(MAX_CHART_CATEGORIES),
    series: z.array(chartSeriesSchema).min(1).max(MAX_CHART_SERIES),
    stacked: z.boolean().optional(),
    showValues: z.boolean().optional(),
    sourceNote: z.string().trim().min(1).optional(),
    captionBadge: z.string().trim().min(1).max(80).optional(),
    axis: chartAxisSchema.optional(),
  })
  .superRefine((payload, ctx) => {
    refineChartIds(payload, ctx)
    refineChartShape(payload, ctx)
    refineChartAxis(payload, ctx)
  })
