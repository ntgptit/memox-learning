import type { ReactNode } from 'react'

import { ChartBlockView } from '../../../../core/blocks/chart-block.tsx'
import type { EbookCustomBlockRenderProps } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { translationKey } from '../../../../core/schema/index.ts'
import { q53InfographicDataSchema, type Q53InfographicData } from '../model/custom-blocks.schema.ts'

type Panel = Q53InfographicData['panels'][number]

function MetaBullets({
  meta,
  bullet,
}: {
  meta: NonNullable<Q53InfographicData['meta']>
  bullet: 'dot' | 'bullseye'
}): ReactNode {
  const symbol = bullet === 'bullseye' ? '◎' : '●'
  return (
    <ul className="tr-q53-meta flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium sm:text-sm">
      {meta.map((item, idx) => (
        <li key={idx} className="inline-flex items-baseline gap-1.5">
          <span aria-hidden="true" className="tr-q53-bullet text-[10px]">
            {symbol}
          </span>
          <span>
            <strong className="font-semibold">{renderInlineEmphasis(item.label)}:</strong>{' '}
            <span>{renderInlineEmphasis(item.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function RankedTableBody({
  columns,
  rows,
  splitHeader,
}: {
  columns?: readonly string[]
  rows: ReadonlyArray<{ rank: string; cells: readonly string[] }>
  splitHeader?: string
}): ReactNode {
  const colSpan = 1 + (columns?.length ?? rows[0]?.cells.length ?? 1)
  return (
    <div className="w-full overflow-x-auto">
      <table className="tr-q53-table w-full border-collapse text-center text-xs sm:text-sm">
      {splitHeader || (columns && columns.length > 0) ? (
        <thead>
          {splitHeader ? (
            <tr>
              <th
                colSpan={colSpan}
                className="tr-q53-split-head px-3 py-2.5 text-center text-sm font-bold leading-snug"
              >
                {renderInlineEmphasis(splitHeader)}
              </th>
            </tr>
          ) : null}
          {columns && columns.length > 0 ? (
            <tr className="tr-q53-col-head">
              <th className="w-12 px-2 py-1.5" aria-label="순위" />
              {columns.map((col, idx) => (
                <th key={idx} className="px-2.5 py-1.5 font-bold">
                  <span className="tr-q53-col-chip inline-flex items-center justify-center rounded px-2.5 py-0.5 text-xs font-bold">
                    {renderInlineEmphasis(col)}
                  </span>
                </th>
              ))}
            </tr>
          ) : null}
        </thead>
      ) : null}
      <tbody>
        {rows.map((row, idx) => (
          <tr key={idx} className="tr-q53-row">
            <th scope="row" className="tr-q53-rank w-12 whitespace-nowrap border px-2 py-2 font-bold">
              {renderInlineEmphasis(row.rank)}
            </th>
            {row.cells.map((cell, cIdx) => (
              <td key={cIdx} className="border px-2.5 py-2 text-pretty font-medium">
                {renderInlineEmphasis(cell)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  )
}

function PanelContent({
  panel,
  panelBlockId,
  chartTitleTr,
}: {
  panel: Panel
  panelBlockId: string
  chartTitleTr?: string
}): ReactNode {
  if (panel.kind === 'chart') {
    const hideTitle = panel.title !== undefined && panel.chart.title === panel.title
    const payload = hideTitle ? { ...panel.chart, title: undefined } : panel.chart
    const showExternalTitleTr = (hideTitle || panel.chart.title === undefined) && chartTitleTr !== undefined && chartTitleTr !== panel.title
    return (
      <div className="tr-q53-chart flex w-full flex-col gap-1">
        {showExternalTitleTr ? (
          <p className="tr-translation-vi eb-muted-ink text-center text-pretty text-xs leading-5">
            {renderInlineEmphasis(chartTitleTr)}
          </p>
        ) : null}
        <ChartBlockView
          block={{
            blockId: panelBlockId,
            kind: 'chart',
            fallbackText: panel.title ?? panel.chart.title ?? 'chart',
            payload,
          }}
        />
      </div>
    )
  }
  if (panel.kind === 'ranked-table') {
    return <RankedTableBody columns={panel.columns} rows={panel.rows} />
  }
  return (
    <ul className="flex flex-col gap-1.5 text-xs leading-5 sm:text-sm sm:leading-6">
      {panel.items.map((item, idx) => (
        <li key={idx} className="flex items-start gap-1.5">
          <span aria-hidden="true" className="mt-0.5 shrink-0">•</span>
          <span className="min-w-0 text-pretty">{renderInlineEmphasis(item)}</span>
        </li>
      ))}
    </ul>
  )
}

export function renderQ53Infographic({
  blockId,
  payloadVersion,
  data,
  fallbackText,
  mode,
  host,
}: EbookCustomBlockRenderProps): ReactNode {
  if (payloadVersion !== 1) {
    return (
      <div data-custom-block="q53-infographic" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const parsed = q53InfographicDataSchema.safeParse(data)
  if (!parsed.success) {
    return (
      <div data-custom-block="q53-infographic" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const info = parsed.data
  const layout = info.layout ?? 'rounded'
  const tr = (key: string) => (host.showTranslation ? host.translations[key] : undefined)
  const blockTranslation = tr(translationKey.block(blockId))
  const metaTranslation = tr(translationKey.customField(blockId, 'meta'))
  const panelsTranslation = tr(translationKey.customField(blockId, 'panels'))
  const translatedNotes = [blockTranslation, metaTranslation, panelsTranslation].filter(
    (entry): entry is string => entry !== undefined && entry.length > 0,
  )

  if (mode === 'reading') {
    return (
      <div
        data-custom-block="q53-infographic"
        data-q53-layout={layout}
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
      >
        {info.meta ? <MetaBullets meta={info.meta} bullet="dot" /> : null}
        <div className="flex flex-col gap-4">
          {info.panels.map((panel, idx) => {
            const panelBlockId = `${blockId}-p${String(idx)}`
            return (
              <div key={idx} className="flex flex-col gap-2">
                {panel.title ? <p className="text-sm font-bold">{renderInlineEmphasis(panel.title)}</p> : null}
                <PanelContent panel={panel} panelBlockId={panelBlockId} chartTitleTr={tr(translationKey.block(panelBlockId))} />
              </div>
            )
          })}
        </div>
        {translatedNotes.map((note, idx) => (
          <p key={idx} className="tr-translation-vi eb-muted-ink whitespace-pre-line text-pretty text-xs leading-5">
            {renderInlineEmphasis(note)}
          </p>
        ))}
      </div>
    )
  }

  if (layout === 'split-grid' && info.panels.length === 2) {
    const [leftPanel, rightPanel] = info.panels
    return (
      <div className="flex flex-col gap-2">
        <div
          data-custom-block="q53-infographic"
          data-q53-layout="split-grid"
          className="tr-q53-split grid grid-cols-1 border sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
        >
          <div className="flex flex-col gap-2.5 border-b p-3.5 sm:border-r sm:border-b-0 sm:p-4">
            {info.meta ? <MetaBullets meta={info.meta} bullet="bullseye" /> : null}
            {leftPanel?.title ? (
              <p className="text-center text-sm font-bold">{renderInlineEmphasis(leftPanel.title)}</p>
            ) : null}
            {leftPanel ? (
              <PanelContent
                panel={leftPanel}
                panelBlockId={`${blockId}-p0`}
                chartTitleTr={tr(translationKey.block(`${blockId}-p0`))}
              />
            ) : null}
          </div>
          <div className="flex flex-col">
            {rightPanel?.kind === 'ranked-table' ? (
              <RankedTableBody columns={rightPanel.columns} rows={rightPanel.rows} splitHeader={rightPanel.title} />
            ) : rightPanel ? (
              <div className="flex flex-col gap-2 p-3.5 sm:p-4">
                {rightPanel.title ? (
                  <div className="tr-q53-split-head -mx-3.5 -mt-3.5 mb-2 px-3 py-2 text-center text-sm font-bold sm:-mx-4 sm:-mt-4">
                    {renderInlineEmphasis(rightPanel.title)}
                  </div>
                ) : null}
                <PanelContent
                  panel={rightPanel}
                  panelBlockId={`${blockId}-p1`}
                  chartTitleTr={tr(translationKey.block(`${blockId}-p1`))}
                />
              </div>
            ) : null}
          </div>
        </div>
        {translatedNotes.map((note, idx) => (
          <p key={idx} className="tr-translation-vi eb-muted-ink whitespace-pre-line text-pretty text-xs leading-5">
            {renderInlineEmphasis(note)}
          </p>
        ))}
      </div>
    )
  }

  const gridCols =
    info.panels.length === 1
      ? 'grid-cols-1'
      : info.panels.length === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2'

  return (
    <div className="flex flex-col gap-2">
      <div
        data-custom-block="q53-infographic"
        data-q53-layout="rounded"
        className="tr-q53-box flex flex-col gap-4 rounded-xl border px-4 py-4 sm:px-5 sm:py-5"
      >
        {info.meta ? <MetaBullets meta={info.meta} bullet="dot" /> : null}
        <div className={`grid gap-4 ${gridCols}`}>
          {info.panels.map((panel, idx) => {
            const panelBlockId = `${blockId}-p${String(idx)}`
            return (
              <div key={idx} className="tr-q53-subpanel relative mt-2.5 flex flex-col rounded-xl border px-3 pb-3 pt-5">
                {panel.title ? (
                  <div className="tr-q53-pill-head absolute -top-3.5 left-1/2 max-w-[92%] -translate-x-1/2 rounded-[calc(0.5lh+0.25rem)] px-3.5 py-1 text-center text-xs font-bold leading-tight sm:whitespace-nowrap sm:px-4 sm:text-sm">
                    {renderInlineEmphasis(panel.title)}
                  </div>
                ) : null}
                <PanelContent
                  panel={panel}
                  panelBlockId={panelBlockId}
                  chartTitleTr={tr(translationKey.block(panelBlockId))}
                />
              </div>
            )
          })}
        </div>
      </div>
      {translatedNotes.map((note, idx) => (
        <p key={idx} className="tr-translation-vi eb-muted-ink whitespace-pre-line text-pretty text-xs leading-5">
          {renderInlineEmphasis(note)}
        </p>
      ))}
    </div>
  )
}
