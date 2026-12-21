import type { ReactNode } from 'react'

import { chartSeriesRender } from '../schema/index.ts'
import type { ChartPayload, ChartPreparedData, ChartSvgA11yProps } from '../strategies/contracts.ts'
import { chartColour, formatChartValue, pieSlices } from './chart-geometry.ts'
import { LegendSwatch } from './chart-marks.tsx'

export function PieChart({ payload, svgProps }: { payload: ChartPayload; svgProps: ChartSvgA11yProps }): ReactNode {
  const values = payload.series[0]?.values ?? []
  const size = 220
  const half = size / 2
  return (
    <svg {...svgProps} viewBox={`0 0 ${String(size)} ${String(size)}`} width="100%" style={{ maxWidth: `${String(size)}px` }} className="mx-auto block h-auto">
      {pieSlices(values, half, half, half - 4).map((slice) =>
        slice.full ? (
          <circle key={slice.index} data-chart-mark="slice" cx={half} cy={half} r={half - 4} fill={chartColour(slice.index)} />
        ) : (
          <path key={slice.index} data-chart-mark="slice" d={slice.path} fill={chartColour(slice.index)} stroke="var(--eb-paper)" strokeWidth={1.5} />
        ),
      )}
      <circle data-chart-hole="" cx={half} cy={half} r={0} fill="var(--eb-paper)" />
    </svg>
  )
}

export function PieLegend({
  entries,
  values,
  unit,
  compact,
  print,
  anchorPrefix,
}: {
  entries: ChartPreparedData['categoryTranslations']
  values: readonly number[]
  unit: string
  compact: boolean
  print: boolean
  anchorPrefix?: string
}): ReactNode {
  return (
    <ul data-chart-legend="" className={compact ? 'flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs' : 'flex flex-col gap-1.5 text-sm'}>
      {entries.map(({ category, translated: label }, idx) => (
        <li
          key={category.categoryId}
          data-evidence-anchor={anchorPrefix ? `${anchorPrefix}:${category.categoryId}` : undefined}
          className="inline-flex items-center gap-1.5"
        >
          <LegendSwatch colourIndex={idx} mark="slice" print={print} />
          <span>{category.label}</span>
          {label ? <span className="eb-muted-ink">{` · ${label}`}</span> : null}{' '}
          <span className="font-semibold tabular-nums">{`${formatChartValue(values[idx] ?? 0)}${unit}`}</span>
        </li>
      ))}
    </ul>
  )
}

export function SeriesLegend({
  data,
  lineCount,
  print,
}: {
  data: ChartPreparedData
  lineCount: number
  print: boolean
}): ReactNode {
  const { payload, seriesLabels } = data
  if (payload.chartType === 'pie' || payload.series.length <= 1) return null
  return (
    <ul data-chart-legend="" className={print ? 'flex flex-col gap-1.5 text-xs sm:text-sm' : 'flex flex-wrap gap-x-4 gap-y-1.5 text-sm'}>
      {payload.series.map((series, idx) => {
        const label = seriesLabels[idx]?.translated
        return (
          <li key={series.seriesId} className="inline-flex items-center gap-1.5">
            <LegendSwatch colourIndex={idx} mark={chartSeriesRender(payload.chartType, series)} lineCount={lineCount} print={print} />
            <span>{series.label}</span>
            {label ? <span className="eb-muted-ink">{` · ${label}`}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}
