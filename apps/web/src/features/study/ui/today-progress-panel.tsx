import { ChevronRightIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ProgressRing, StreakDay, StreakIcon } from '@/shared/ui'

import type { TodayPanel } from './today-view-types'

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const

export function TodayProgressPanel({ panel }: { panel: TodayPanel }) {
  const t = useT()
  const { formatDate } = useIntl()
  const { progress, streak, note, latest } = panel
  const progressLine =
    progress.percent === null
      ? t('today.progress.none')
      : t('today.progress.line', { done: progress.done, total: progress.total, percent: progress.percent })
  const dayLabel = (day: string) => formatDate(`${day}T00:00:00`, { day: 'numeric', month: 'numeric' })
  const noteLine =
    note.kind === 'keep'
      ? t('today.streak.keep')
      : note.kind === 'restart'
        ? t('today.streak.restart')
        : note.kind === 'best'
          ? t('today.streak.best', { count: note.longest, range: `${dayLabel(note.range.from)} – ${dayLabel(note.range.to)}` })
          : null
  return (
    <>
      <div data-part="side/panel/cl" className="flex items-center gap-4">
        <ProgressRing value={progress.percent} className="size-16" />
        <div className="flex min-w-0 flex-col">
          <h2 data-part="side/panel/cl/h3" className="type-item text-foreground">
            {t('today.progress.title')}
          </h2>
          <p data-part="side/panel/cl/meta" className="type-meta text-muted-foreground">
            {progressLine}
          </p>
        </div>
      </div>
      <ol aria-label={t('today.week.label')} data-part="side/panel/week" className="grid grid-cols-7 gap-1">
        {streak.week.map((day, index) => {
          const short = t('home.streak.day', { weekday: WEEKDAYS[index] ?? 7 })
          const said = t(day.studied ? 'today.week.day' : 'today.week.missed', { day: short })
          return (
            <li key={day.day} className="flex flex-col items-center gap-2">
              <span
                data-part={index === 0 ? 'side/panel/week/i' : `side/panel/week/i-${index + 1}`}
                className={cn(
                  'grid size-8 place-items-center rounded-full',
                  day.studied ? null : 'bg-rail',
                  day.today && !day.studied ? 'ring-2 ring-rail-fill' : null,
                )}
              >
                {day.studied ? <StreakDay className="size-8" /> : null}
              </span>
              <span aria-hidden="true" className="type-meta text-muted-foreground">
                {short}
              </span>
              <span className="sr-only type-meta">{day.today ? t('today.week.today', { label: said }) : said}</span>
            </li>
          )
        })}
      </ol>
      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <AppLink
          to="/stats/streak"
          data-part="side/panel/row"
          className="-mx-3 flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:bg-accent/50"
        >
          <span data-part="side/panel/row/rb" className="flex min-w-0 flex-1 flex-col">
            <span data-part="side/panel/row/rb/tt" className="flex items-center gap-2 type-item text-foreground">
              <StreakIcon className="size-5 shrink-0" />
              {t('today.streak.title', { count: streak.current })}
            </span>
            {noteLine === null ? null : (
              <span data-part="side/panel/row/rb/st" className="type-meta text-muted-foreground">
                {noteLine}
              </span>
            )}
          </span>
          <ChevronRightIcon aria-hidden="true" data-part="side/panel/row/go" className="size-5 shrink-0 text-link" />
        </AppLink>
        {latest === null ? null : (
          <p className="type-meta text-muted-foreground">
            {latest.isToday
              ? t('today.summary.today', { time: latest.elapsed, count: latest.cards })
              : t('today.summary.earlier', { day: dayLabel(latest.day), time: latest.elapsed, count: latest.cards })}
          </p>
        )}
      </div>
    </>
  )
}
