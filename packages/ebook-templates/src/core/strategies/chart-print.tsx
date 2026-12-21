import { LabelledPieChart, pieLayout } from '../blocks/chart-pie.tsx'
import { HorizontalChart, PieLegend, SeriesLegend, VerticalChart } from '../blocks/chart-svg.tsx'
import { verticalChartLayout } from '../blocks/chart-vertical-layout.ts'
import { chartSeriesRender } from '../schema/index.ts'
import type { ChartRenderProps, ChartRenderStrategy } from './contracts.ts'

function PrintChartView({ data, titleId, renderDataTable }: ChartRenderProps) {
  const { blockId, payload, compact, title, note, captionBadge, chartName, svgProps, categoryTranslations, unitSuffix, unitLabel, fitWidth, frameRef } = data
  const anchorPrefix = compact ? undefined : `chart:${blockId}`
  const categoryIds = payload.categories.map((category) => category.categoryId)
  const isPie = payload.chartType === 'pie'
  const isHorizontal = payload.chartType === 'bar-horizontal'
  const unitOnAxis = !isPie && !isHorizontal && payload.unit !== undefined
  const verticalLayout = isPie || isHorizontal ? null : verticalChartLayout(payload, { compact, fitWidth, unitOnAxis })
  const showTable = (verticalLayout?.hiddenLabels.length ?? 0) > 0
  const lineCount = payload.series.filter((series) => chartSeriesRender(payload.chartType, series) === 'line').length
  const pieSeries = payload.series[0]
  const pie = isPie
    ? pieLayout(
        payload.categories.map((category, idx) => ({ label: category.label, value: pieSeries?.values[idx] ?? 0 })),
        unitSuffix,
        { compact, fitWidth },
      )
    : null
  const hasPieTranslations = categoryTranslations.some((entry) => entry.translated !== undefined)
  const axisCategoryTranslations = isPie ? [] : categoryTranslations.filter((entry) => entry.translated !== undefined)
  const unitHidden = payload.unit !== undefined && (unitOnAxis || isPie)
  const hasSeriesLegend = !isPie && payload.series.length > 1
  const legendBeside = hasSeriesLegend && lineCount < payload.series.length

  const frame = (
    <div
      ref={frameRef}
      data-chart-frame=""
      role="region"
      tabIndex={0}
      aria-label={chartName}
      className={legendBeside ? 'min-w-0 overflow-x-auto sm:grow sm:basis-0' : 'overflow-x-auto'}
    >
      {pie !== null ? (
        <LabelledPieChart values={pieSeries?.values ?? []} layout={pie} svgProps={{ ...svgProps }} anchorPrefix={anchorPrefix} categoryIds={categoryIds} />
      ) : isHorizontal ? (
        <HorizontalChart payload={payload} svgProps={svgProps} compact={compact} print fitWidth={fitWidth} anchorPrefix={anchorPrefix} />
      ) : (
        verticalLayout && <VerticalChart layout={verticalLayout} svgProps={svgProps} compact={compact} print unit={unitOnAxis ? payload.unit : undefined} anchorPrefix={anchorPrefix} />
      )}
    </div>
  )

  return (
    <figure data-chart={blockId} data-chart-type={payload.chartType} data-chart-style="print" className="flex flex-col gap-3">
      {title.source || title.translated || payload.unit ? (
        <div data-chart-head="" className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 flex-col gap-0.5">
            {title.source ? (
              <p id={titleId} className="text-pretty text-base font-semibold text-foreground">
                {title.source}
              </p>
            ) : null}
            {title.translated ? <p className="eb-muted-ink text-pretty text-sm">{title.translated}</p> : null}
          </div>
          {unitLabel !== undefined ? (
            <span data-chart-unit-note="" className={unitHidden ? 'sr-only' : 'eb-muted-ink text-xs'}>
              {unitLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      {legendBeside ? (
        <div data-chart-row="" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          {frame}
          <div className="shrink-0">
            <SeriesLegend data={data} lineCount={lineCount} print />
          </div>
        </div>
      ) : (
        frame
      )}

      {!legendBeside ? <SeriesLegend data={data} lineCount={lineCount} print /> : null}

      {pie !== null ? (
        <div className={hasPieTranslations ? undefined : 'sr-only'}>
          <PieLegend entries={categoryTranslations} values={pieSeries?.values ?? []} unit={unitSuffix} compact print />
        </div>
      ) : null}

      {axisCategoryTranslations.length > 0 ? (
        <ul data-chart-category-translations="" className="eb-muted-ink flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {axisCategoryTranslations.map(({ category, translated: label }) => (
            <li key={category.categoryId}>{`${category.label} · ${label ?? ''}`}</li>
          ))}
        </ul>
      ) : null}

      {renderDataTable(showTable)}

      {captionBadge?.source || captionBadge?.translated ? (
        <div data-chart-caption-badge="" className="flex flex-col items-end gap-0.5">
          {captionBadge.source ? (
            <span className="tr-chart-caption-badge inline-block px-2.5 py-0.5 text-xs font-medium leading-5">
              {captionBadge.source}
            </span>
          ) : null}
          {captionBadge.translated ? (
            <span className="eb-muted-ink text-xs">{captionBadge.translated}</span>
          ) : null}
        </div>
      ) : null}

      {note.source || note.translated ? (
        <figcaption className="eb-muted-ink flex flex-col gap-0.5 text-xs">
          {note.source ? <span>{note.source}</span> : null}
          {note.translated ? <span>{note.translated}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  )
}

export const printChartStrategy: ChartRenderStrategy = {
  id: 'print',
  style: 'print',
  Render: PrintChartView,
}
