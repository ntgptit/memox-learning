import { HorizontalChart, PieChart, PieLegend, SeriesLegend, VerticalChart } from '../blocks/chart-svg.tsx'
import { verticalChartLayout } from '../blocks/chart-vertical-layout.ts'
import { chartSeriesRender } from '../schema/index.ts'
import type { ChartRenderProps, ChartRenderStrategy } from './contracts.ts'

function ScreenChartView({ data, titleId, renderDataTable }: ChartRenderProps) {
  const { blockId, payload, compact, title, note, captionBadge, chartName, svgProps, categoryTranslations, unitSuffix, unitLabel, fitWidth, frameRef } = data
  const anchorPrefix = compact ? undefined : `chart:${blockId}`
  const isPie = payload.chartType === 'pie'
  const isHorizontal = payload.chartType === 'bar-horizontal'
  const verticalLayout = isPie || isHorizontal ? null : verticalChartLayout(payload, { compact, fitWidth, unitOnAxis: false })
  const showTable = (verticalLayout?.hiddenLabels.length ?? 0) > 0
  const lineCount = payload.series.filter((series) => chartSeriesRender(payload.chartType, series) === 'line').length
  const pieSeries = payload.series[0]
  const axisCategoryTranslations = isPie ? [] : categoryTranslations.filter((entry) => entry.translated !== undefined)

  return (
    <figure data-chart={blockId} data-chart-type={payload.chartType} className="flex flex-col gap-3">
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
            <span data-chart-unit-note="" className="eb-muted-ink text-xs">
              {unitLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      <SeriesLegend data={data} lineCount={lineCount} print={false} />

      <div
        ref={frameRef}
        data-chart-frame=""
        role="region"
        tabIndex={0}
        aria-label={chartName}
        className={
          isPie
            ? compact
              ? 'flex flex-col items-center gap-2 overflow-x-auto'
              : 'flex flex-col items-center gap-3 overflow-x-auto sm:flex-row sm:items-start'
            : 'overflow-x-auto'
        }
      >
        {isPie ? (
          <>
            <div className={compact ? 'w-full max-w-32 shrink-0' : 'w-full max-w-60 shrink-0'}>
              <PieChart payload={payload} svgProps={svgProps} />
            </div>
            <PieLegend entries={categoryTranslations} values={pieSeries?.values ?? []} unit={unitSuffix} compact={compact} print={false} anchorPrefix={anchorPrefix} />
          </>
        ) : isHorizontal ? (
          <HorizontalChart payload={payload} svgProps={svgProps} compact={compact} print={false} fitWidth={fitWidth} anchorPrefix={anchorPrefix} />
        ) : (
          verticalLayout && <VerticalChart layout={verticalLayout} svgProps={svgProps} compact={compact} print={false} anchorPrefix={anchorPrefix} />
        )}
      </div>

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
            <span className="eb-chart-caption-badge inline-block rounded px-2 py-0.5 text-xs font-medium">
              {captionBadge.source}
            </span>
          ) : null}
          {captionBadge.translated ? <span className="eb-muted-ink text-xs">{captionBadge.translated}</span> : null}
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

export const screenChartStrategy: ChartRenderStrategy = {
  id: 'screen',
  style: 'screen',
  Render: ScreenChartView,
}
