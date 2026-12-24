import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ProgressRing, sectionSurfaceClassName, StreakDay, StreakIcon } from '@/shared/ui'

import type { HomeProgress } from './home-view-types'

const CELL =
  'flex h-full min-w-0 flex-col items-start gap-1 rounded-2xl px-2.5 py-2 transition-colors hover:bg-accent/50 md:flex-row md:items-center md:gap-4 md:px-4 md:py-2.5'

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const
const SPARKLINE_SLOTS = 7
const SPARKLINE_BOTTOM = 26
const SPARKLINE_MAX = 24
const SPARKLINE_ACTIVE_MIN = 6
const SPARKLINE_EMPTY = 4

function WeekDots({ week, part }: { week: HomeProgress['streak']['week']; part: string }) {
  const t = useT()
  return (
    <>
      <span aria-hidden="true" data-part={`${part}/dots`} className="flex items-center gap-1 lg:hidden">
        {week.map((day) => (
          <span key={day.day} className={cn('size-2 rounded-full', day.studied ? 'bg-rail-fill' : 'bg-rail', day.today && !day.studied && 'ring-1 ring-rail-fill')} />
        ))}
      </span>
      <span aria-hidden="true" data-part={`${part}/week`} className="hidden grid-cols-7 gap-1 lg:grid">
        {week.map((day, index) => (
          <span key={day.day} className="flex flex-col items-center gap-2">
            {day.studied ? <StreakDay className="size-6 xl:size-7" /> : <span className={cn('size-6 xl:size-7 rounded-full', day.today ? 'ring-2 ring-rail-fill ring-inset' : 'bg-rail')} />}
            <span className={cn('type-meta', day.today ? 'text-foreground' : 'text-muted-foreground')}>{t('home.streak.day', { weekday: WEEKDAYS[index] ?? 7 })}</span>
          </span>
        ))}
      </span>
    </>
  )
}

function WeekSparkline({ days }: { days: HomeProgress['weekDays'] }) {
  const trimmed = days.slice(-SPARKLINE_SLOTS)
  const padded = [
    ...Array.from({ length: Math.max(0, SPARKLINE_SLOTS - trimmed.length) }, (_, index) => ({
      day: `empty-${index}`,
      learnedCards: 0,
    })),
    ...trimmed,
  ]
  const peak = Math.max(1, ...padded.map((day) => day.learnedCards))
  return (
    <svg aria-hidden="true" data-slot="week-sparkline" data-part="tray/gain/spark" viewBox="0 0 84 28" className="hidden h-7 w-21 shrink-0 md:block large-type:max-lg:hidden">
      {padded.map((day, index) => {
        const active = day.learnedCards > 0
        const height = active ? Math.max(SPARKLINE_ACTIVE_MIN, Math.round((day.learnedCards / peak) * SPARKLINE_MAX)) : SPARKLINE_EMPTY
        const x = 2 + index * 12
        return (
          <g key={day.day}>
            <rect x={x} y={2} width={8} height={SPARKLINE_MAX} rx={3} data-slot="sparkline-track" className="fill-muted" />
            <rect
              x={x}
              y={SPARKLINE_BOTTOM - height}
              width={8}
              height={height}
              rx={3}
              data-slot="sparkline-bar"
              className={active ? 'fill-rail-fill' : 'fill-rail'}
            />
          </g>
        )
      })}
    </svg>
  )
}

export function HomeProgressTray({ progress }: { progress: HomeProgress }) {
  const t = useT()
  const { learned, streak, weekLearned, weekDays } = progress
  return (
    <ul
      aria-label={t('home.progress.name')}
      data-slot="section-surface"
      data-surface="tray"
      data-part="tray"
      className={sectionSurfaceClassName({ surface: 'tray', density: 'flush', className: 'grid grid-cols-3 divide-x divide-border lg:grid-cols-12' })}
    >
      <li className="min-w-0 p-1 md:p-2 lg:col-span-3">
        <AppLink to="/stats" data-part="tray/learned" className={CELL}>
          <ProgressRing value={learned.percent} className="hidden md:block md:size-12 large-type:max-lg:hidden" />
          <span className="flex min-w-0 flex-col gap-0.5 md:gap-1">
            <span className="type-item tabular-nums">{t('home.progress.learned', { count: learned.count })}</span>
            <span aria-hidden="true" className="text-muted-foreground type-meta md:hidden">{t('home.progress.learnedShort')}</span>
            <span className="sr-only text-muted-foreground type-meta md:not-sr-only">{t('home.progress.learnedShare', { percent: learned.percent })}</span>
            {learned.learningCount > 0 ? <span className="hidden truncate text-link type-meta md:inline">{t('home.progress.learning', { count: learned.learningCount })}</span> : null}
          </span>
        </AppLink>
      </li>
      <li className="min-w-0 p-1 md:p-2 lg:col-span-5">
        <AppLink to="/stats/streak" data-part="tray/streak" className={cn(CELL, 'md:flex-col md:items-stretch md:gap-3')}>
          <span className="flex min-w-0 items-center gap-1 md:gap-2">
            <StreakIcon className="size-5 large-type:max-lg:hidden" />
            <span className="whitespace-nowrap type-item tabular-nums md:hidden">{t('home.progress.streakShort', { count: streak.current })}</span>
            <span className="hidden min-w-0 truncate type-item tabular-nums md:inline">{t('home.progress.streak', { count: streak.current })}</span>
            {streak.longest > 0 ? <span className="ml-auto hidden shrink-0 pl-2 text-muted-foreground type-meta xl:inline">{t('home.progress.record', { count: streak.longest })}</span> : null}
          </span>
          <WeekDots week={streak.week} part="tray/streak" />
        </AppLink>
      </li>
      <li className="min-w-0 p-1 md:p-2 lg:col-span-4">
        <AppLink to="/stats" data-part="tray/gain" className={cn(CELL, 'md:justify-between')}>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="type-item tabular-nums">{t('home.progress.gain', { count: weekLearned })}</span>
            <span aria-hidden="true" className="text-muted-foreground type-meta md:hidden">{t('home.progress.gainShort')}</span>
            <span className="sr-only text-muted-foreground type-meta md:not-sr-only">{t('home.progress.gainCaption')}</span>
          </span>
          <WeekSparkline days={weekDays} />
        </AppLink>
      </li>
    </ul>
  )
}
