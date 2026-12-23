import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useHost, useKit } from '../kit/context.tsx'
import { stripInlineEmphasis } from '../primitives/book-inline-text.tsx'
import { BookTableCellText } from '../primitives/book-table-notes.tsx'
import { stackedCellProps, useTableFit } from '../primitives/book-table-stack.ts'
import { translationKey, type EbookBlock, type EbookChartSeries } from '../schema/index.ts'
import type { ChartPayload, ChartPreparedData, ChartSvgA11yProps } from '../strategies/contracts.ts'
import { formatChartValue } from './chart-geometry.ts'
import { useFitWidth } from './chart-marks.tsx'
import { resolveTranslation } from './translation-text.ts'

type ChartBlock = Extract<EbookBlock, { kind: 'chart' }>

function translated(host: EbookRuntimeHost, key: string, source: string): string | undefined {
  const raw = resolveTranslation(host, key, source)
  const text = stripInlineEmphasis(raw)
  return text === source ? undefined : text
}

function plainChartPayload(payload: ChartPayload): ChartPayload {
  return {
    ...payload,
    title: stripInlineEmphasis(payload.title),
    unit: stripInlineEmphasis(payload.unit),
    sourceNote: stripInlineEmphasis(payload.sourceNote),
    captionBadge: stripInlineEmphasis(payload.captionBadge),
    categories: payload.categories.map((category) => ({ ...category, label: stripInlineEmphasis(category.label) })),
    series: payload.series.map((series) => ({ ...series, label: stripInlineEmphasis(series.label) })),
  }
}

export function ChartBlockView({ block, compact = false }: { block: ChartBlock; compact?: boolean }): ReactNode {
  const host = useHost()
  const kit = useKit()
  const { blockId } = block
  const payload = plainChartPayload(block.payload)
  const titleId = `${blockId}-chart-title`
  const tableId = `${blockId}-chart-data`
  const captionId = `${blockId}-chart-data-caption`
  const title = {
    source: payload.title,
    translated: payload.title === undefined ? undefined : translated(host, translationKey.block(blockId), payload.title),
  }
  const note = {
    source: payload.sourceNote,
    translated: payload.sourceNote === undefined ? undefined : translated(host, translationKey.caption(blockId), payload.sourceNote),
  }
  const captionBadge =
    payload.captionBadge === undefined
      ? undefined
      : {
          source: payload.captionBadge,
          translated: translated(host, translationKey.chartCaptionBadge(blockId), payload.captionBadge),
        }
  const chartName = payload.title ?? host.t('ebook.chart.label')
  const svgProps: ChartSvgA11yProps =
    payload.title !== undefined
      ? { role: 'img', 'aria-labelledby': titleId, 'aria-describedby': tableId }
      : { role: 'img', 'aria-label': chartName, 'aria-describedby': tableId }
  const unitSuffix = payload.unit ?? ''
  const seriesHeader = (series: EbookChartSeries) =>
    payload.unit !== undefined && series.axis !== 'secondary' ? `${series.label} (${payload.unit})` : series.label
  const categoryTranslations = payload.categories.map((category) => ({
    category,
    translated: translated(host, translationKey.chartCategory(blockId, category.categoryId), category.label),
  }))
  const seriesLabels = payload.series.map((series) => ({
    seriesId: series.seriesId,
    label: series.label,
    translated: translated(host, translationKey.chartSeries(blockId, series.seriesId), series.label),
  }))
  const [frameRef, fitWidth] = useFitWidth<HTMLDivElement>()

  const data: ChartPreparedData = {
    blockId,
    payload,
    compact,
    title,
    note,
    captionBadge,
    chartName,
    svgProps,
    categoryTranslations,
    seriesLabels,
    unitSuffix,
    unitLabel: payload.unit !== undefined ? host.t('ebook.chart.unit', { unit: payload.unit }) : undefined,
    fitWidth,
    frameRef,
  }

  const { frameRef: tableFrameRef, frameProps: tableFrameProps } = useTableFit()
  const renderDataTable = (showTable: boolean): ReactNode => (
    <div
      data-chart-table={showTable ? 'visible' : 'hidden'}
      ref={tableFrameRef}
      {...tableFrameProps}
      className={showTable ? 'overflow-x-auto rounded-xl border border-border' : 'sr-only'}
      {...(showTable ? { role: 'region', tabIndex: 0, 'aria-labelledby': captionId } : {})}
    >
      <table id={tableId} className={showTable ? 'w-full border-collapse text-left text-sm' : undefined}>
        <caption id={captionId} className={showTable ? 'sr-only' : 'text-left'}>
          {chartName}
        </caption>
        <thead>
          <tr className={showTable ? 'border-b border-border bg-muted/50' : undefined}>
            <th scope="col" className={showTable ? 'px-2 sm:px-3 py-2 font-semibold text-foreground' : undefined}>
              {host.t('ebook.chart.category')}
            </th>
            {payload.series.map((series) => (
              <th key={series.seriesId} scope="col" className={showTable ? 'px-2 sm:px-3 py-2 text-right font-semibold text-foreground' : undefined}>
                {seriesHeader(series)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categoryTranslations.map(({ category, translated: label }, catIdx) => (
            <tr key={category.categoryId} className={showTable ? 'border-b border-border last:border-b-0' : undefined}>
              <th scope="row" {...stackedCellProps(undefined, 0)} className={showTable ? 'px-2 sm:px-3 py-1.5 font-normal text-foreground' : undefined}>
                <BookTableCellText text={showTable ? `${category.label}${label ?? ''}` : ''}>{label ? `${category.label} (${label})` : category.label}</BookTableCellText>
              </th>
              {payload.series.map((series) => (
                <td key={series.seriesId} {...stackedCellProps({ label: seriesHeader(series), size: 'short' }, 1)} className={showTable ? 'px-2 sm:px-3 py-1.5 text-right tabular-nums text-foreground' : undefined}>
                  {formatChartValue(series.values[catIdx] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  const chartStrategy = kit.strategies.chart
  return <chartStrategy.Render data={data} titleId={titleId} renderDataTable={renderDataTable} />
}
