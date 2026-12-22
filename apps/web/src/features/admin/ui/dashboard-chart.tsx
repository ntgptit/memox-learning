import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts'

import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { sectionSurfaceClassName } from '@/shared/ui'

import type { DashboardDay } from '../data/dashboard-reader'

export type ChartSeries = 'all' | 'learners' | 'sessions' | 'newCards'
type ChartRange = '14d' | '30d'

interface TooltipEntry {
  dataKey?: string
  value?: number | string
  payload?: { label?: string }
}

const SERIES_META = [
  { key: 'activeLearners', id: 'learners', color: 'var(--chart-1)', dotClass: 'bg-chart-1' },
  { key: 'sessions', id: 'sessions', color: 'var(--chart-4)', dotClass: 'bg-chart-4' },
  { key: 'newCards', id: 'newCards', color: 'var(--chart-3)', dotClass: 'bg-chart-3' },
] as const

function DashboardTooltip({
  active,
  payload,
  label,
  labels,
}: {
  active?: boolean
  payload?: readonly TooltipEntry[]
  label?: string
  labels: Readonly<Record<string, string>>
}) {
  const { formatNumber } = useIntl()
  if (!active || payload === undefined || payload.length === 0) return null
  const first = payload[0]
  return (
    <div className="flex min-w-40 flex-col gap-1.5 rounded-2xl border border-border bg-popover px-3 py-2.5 text-popover-foreground shadow-popover-elevated">
      <span className="type-label text-foreground tabular-nums">{label ?? first?.payload?.label ?? ''}</span>
      {payload.map((entry) => {
        if (entry.dataKey === undefined || entry.value === undefined) return null
        const numeric = typeof entry.value === 'number' ? formatNumber(entry.value) : String(entry.value)
        return (
          <span key={entry.dataKey} className="flex items-baseline justify-between gap-4 type-meta">
            <span className="text-muted-foreground">{labels[entry.dataKey] ?? entry.dataKey}</span>
            <span className="type-label text-foreground tabular-nums">{numeric}</span>
          </span>
        )
      })}
    </div>
  )
}

export function DashboardChart({ days }: { days: readonly DashboardDay[] }) {
  const t = useT()
  const { formatNumber, formatDate } = useIntl()
  const [series, setSeries] = useState<ChartSeries>('learners')
  const [range, setRange] = useState<ChartRange>('30d')

  const sliced = useMemo(() => (range === '14d' ? days.slice(-14) : days), [days, range])
  const labels = useMemo<Readonly<Record<string, string>>>(
    () => ({
      activeLearners: t('admin.dash.chartLearners'),
      sessions: t('admin.dash.chartSessions'),
      newCards: t('admin.dash.chartNewCards'),
    }),
    [t],
  )
  const config = useMemo<ChartConfig>(
    () => ({
      activeLearners: { label: labels.activeLearners, color: 'var(--chart-1)' },
      sessions: { label: labels.sessions, color: 'var(--chart-4)' },
      newCards: { label: labels.newCards, color: 'var(--chart-3)' },
    }),
    [labels],
  )
  const data = useMemo(
    () => sliced.map((day) => ({ ...day, label: formatDate(`${day.day}T12:00:00`, { day: 'numeric', month: 'numeric' }) })),
    [sliced, formatDate],
  )
  const activeKeys = series === 'all' ? SERIES_META : SERIES_META.filter((item) => item.id === series)
  const heading =
    series === 'all'
      ? t('admin.dash.allSeriesPerDay')
      : series === 'learners'
        ? t('admin.dash.learnersPerDay')
        : series === 'sessions'
          ? t('admin.dash.sessionsPerDay')
          : t('admin.dash.newCardsPerDay')
  const singleKey = series === 'learners' ? 'activeLearners' : series === 'sessions' ? 'sessions' : series === 'newCards' ? 'newCards' : null
  const total = singleKey === null ? null : sliced.reduce((sum, day) => sum + day[singleKey], 0)

  return (
    <figure data-slot="section-surface" data-surface="raised" data-part="chart" className={sectionSurfaceClassName({ className: 'h-full' })}>
      <div className="flex h-full min-w-0 flex-col gap-4">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <figcaption className="flex min-w-0 flex-col gap-0.5">
            <span className="text-balance type-label text-foreground md:type-item">{heading}</span>
          {total === null ? null : (
            <span className="type-meta text-muted-foreground tabular-nums">{t('admin.dash.chartTotal', { count: formatNumber(total) })}</span>
          )}
        </figcaption>
        <ToggleGroup
          aria-label={t('admin.dash.chartRange')}
          value={[range]}
          onValueChange={(value: string[]) => {
            const next = value[0]
            if (next === '14d' || next === '30d') setRange(next)
          }}
        >
          <ToggleGroupItem value="14d">{t('admin.dash.range14d')}</ToggleGroupItem>
          <ToggleGroupItem value="30d">{t('admin.dash.range30d')}</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <ToggleGroup
        aria-label={t('admin.dash.chartChoice')}
        value={[series]}
        className="flex-wrap"
        onValueChange={(value: string[]) => {
          const next = value[0]
          if (next === 'all' || next === 'learners' || next === 'sessions' || next === 'newCards') setSeries(next)
        }}
      >
        <ToggleGroupItem value="learners">{t('admin.dash.chartLearners')}</ToggleGroupItem>
        <ToggleGroupItem value="sessions">{t('admin.dash.chartSessions')}</ToggleGroupItem>
        <ToggleGroupItem value="newCards">{t('admin.dash.chartNewCards')}</ToggleGroupItem>
        <ToggleGroupItem value="all">{t('admin.dash.chartAll')}</ToggleGroupItem>
      </ToggleGroup>

      <ChartContainer config={config} aria-hidden="true" className="aspect-auto min-h-56 w-full flex-1">
        <BarChart accessibilityLayer={false} data={data} margin={{ left: 0, right: 0, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
          <ChartTooltip cursor={false} content={<DashboardTooltip labels={labels} />} />
          {activeKeys.map((item) => (
            <Bar key={item.key} dataKey={item.key} fill={`var(--color-${item.key})`} radius={[4, 4, 1, 1]} />
          ))}
        </BarChart>
      </ChartContainer>

      {series === 'all' ? (
        <ul aria-hidden="true" className="flex flex-wrap items-center gap-x-4 gap-y-1 type-meta text-muted-foreground">
          {SERIES_META.map((item) => (
            <li key={item.key} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-full', item.dotClass)} />
              {labels[item.key]}
            </li>
          ))}
        </ul>
      ) : null}
      </div>
    </figure>
  )
}
