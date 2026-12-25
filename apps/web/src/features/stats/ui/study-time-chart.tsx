import { useId, useState, type KeyboardEvent, type MouseEvent } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { StatsModel } from '../screens/stats-model'

import { useBucketLabels, useShortDate } from './use-bucket-labels'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

const CROWDED = 8

function axisLabelRoom(unit: StatsModel['chart']['unit'], index: number, count: number) {
  if (count <= CROWDED) return undefined
  if (unit === 'week') return index % 2 === 1 ? 'max-md:invisible' : undefined
  return (count - 1 - index) % 2 === 1 ? 'large-type:max-md:invisible' : undefined
}

export function StudyTimeChart({ chart }: { chart: StatsModel['chart'] }) {
  const t = useT()
  const idBase = useId()
  const shortDate = useShortDate()
  const labels = useBucketLabels(chart.unit, chart.columns)
  const [hovered, setHovered] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const shown = hovered ?? pinned
  const last = chart.columns.length - 1
  const peakMinutes = Math.max(0, ...chart.columns.map((column) => column.minutes))
  const range = t('stats.chart.range', { from: shortDate(chart.from) })
  const columnId = (index: number) => `${idBase}-column-${index}`
  const toggle = (index: number) => setPinned((current) => (current === index ? null : index))
  const columnAt = (event: MouseEvent) => {
    const index = (event.target as Element).closest('[data-column]')?.getAttribute('data-column')
    return index == null ? null : Number(index)
  }
  const onKey = (event: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowLeft: (shown ?? last + 1) - 1, ArrowRight: (shown ?? -1) + 1, Home: 0, End: last }
    if (event.key in moves) {
      event.preventDefault()
      setHovered(Math.min(last, Math.max(0, moves[event.key]!)))
      return
    }
    if ((event.key === 'Enter' || event.key === ' ') && shown !== null) {
      event.preventDefault()
      toggle(shown)
    }
  }
  return (
    <SectionSurface as="section" aria-labelledby="stats-chart-title" data-part="sec" className="flex flex-col gap-6 p-5 md:p-6">
      <div data-part="sec/sh" className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="stats-chart-title" data-part="sec/sh/h2" className="type-heading text-foreground">
            {t(chart.unit === 'week' ? 'stats.chart.titleWeek' : 'stats.chart.titleDay')}
          </h2>
          <p data-part="sec/sh/meta" aria-live="polite" className="type-meta text-muted-foreground">
            {shown === null ? range : labels[shown]?.description}
          </p>
        </div>
        {chart.empty ? null : (
          <span className="inline-flex shrink-0 items-center rounded-full bg-accent px-2.5 py-0.5 type-label text-accent-foreground tabular-nums">
            {t('stats.chart.peak', { minutes: peakMinutes })}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div
          role="group"
          tabIndex={0}
          aria-label={t('stats.chart.label', { unit: chart.unit, from: shortDate(chart.from) })}
          aria-activedescendant={shown === null ? undefined : columnId(shown)}
          className="cursor-pointer rounded-t-lg"
          onMouseMove={(event) => setHovered(columnAt(event))}
          onMouseLeave={() => setHovered(null)}
          onBlur={() => setHovered(null)}
          onClick={(event) => {
            const index = columnAt(event)
            if (index !== null) toggle(index)
          }}
          onKeyDown={onKey}
        >
          <ul data-part="sec/chartbars" className="flex h-30 items-end gap-1.5 border-b border-border md:h-40 md:gap-2.5">
            {chart.columns.map((column, index) => (
              <li key={column.start} id={columnId(index)} data-column={index} aria-label={labels[index]?.description} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <i
                  data-part={`sec/chartbars/${nth('i', index)}`}
                  style={{ height: `${Math.max(column.minutes === 0 ? 1.5 : 4, (column.minutes / chart.top) * 100)}%` }}
                  className={cn('block w-full max-w-6 rounded-t-sm motion-safe:transition-colors md:max-w-8', column.last ? 'bg-rail-fill' : shown === index ? 'bg-rail-fill/75' : 'bg-rail')}
                />
              </li>
            ))}
          </ul>
        </div>
        <div aria-hidden="true" data-part="sec/chartx" className="flex gap-1.5 md:gap-2.5">
          {chart.columns.map((column, index) => (
            <span
              key={column.start}
              data-part={`sec/chartx/${nth('span', index)}`}
              className={cn('min-w-0 flex-1 text-center whitespace-nowrap type-meta text-muted-foreground', axisLabelRoom(chart.unit, index, chart.columns.length))}
            >
              {labels[index]?.axis}
            </span>
          ))}
        </div>
      </div>
      {chart.empty ? (
        <div className="flex flex-col gap-2">
          <p className="type-meta text-muted-foreground">{t('stats.chart.none')}</p>
          <AppLink to="/study/today" className={buttonVariants({ variant: 'link', size: 'sm', className: 'w-fit px-0' })}>
            {t('stats.chart.emptyAction')}
          </AppLink>
        </div>
      ) : null}
    </SectionSurface>
  )
}
