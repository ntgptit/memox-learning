import { ChevronLeftIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink, SectionSurface, StagePageShell, StreakIcon } from '@/shared/ui'

import type { StreakModel } from '../screens/streak-model'

import { STATS_BACK_LINK } from './stats-blocks'
import { StreakCalendar } from './streak-calendar'
import { StreakDayDetail } from './streak-day-detail'

export interface StreakViewProps {
  status: 'loading' | 'error' | 'ready'
  model: StreakModel | null
  onPrevious: () => void
  onNext: () => void
  onToday?: () => void
  onSelect: (day: string) => void
  onKey: (key: string) => string | null
}

const STATS_GRID = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 max-sm:*:last:odd:col-span-2 md:gap-4 large-type:max-md:grid-cols-2 large-type:max-md:*:last:odd:col-span-2'

function Figure({ value, label, part }: { value: string; label: string; part: string }) {
  return (
    <div data-part={part} className="flex min-w-0 flex-col-reverse justify-end gap-1 rounded-2xl border border-border bg-card p-3 md:p-4">
      <dt data-part={`${part}/span`} className="type-meta text-muted-foreground">
        {glueLastWord(label)}
      </dt>
      <dd data-part={`${part}/b`} className="type-stat text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  )
}

export function StreakView({ status, model, onPrevious, onNext, onToday, onSelect, onKey }: StreakViewProps) {
  const t = useT()
  const ready = status === 'ready' && model !== null
  const band = (
    <div className="flex flex-col gap-0 md:gap-6">
      <div className="flex flex-col gap-0 md:gap-2">
        <AppLink to="/stats" data-part="more" className={STATS_BACK_LINK}>
          <ChevronLeftIcon aria-hidden="true" data-part="more/i" className="size-4" />
          {t('nav.area.progress')}
        </AppLink>
        <div data-part="cl" className="flex items-center gap-4">
          <span aria-hidden="true" data-part="cl/lic" className="hidden size-11 shrink-0 place-items-center rounded-2xl border border-border bg-card md:grid md:size-12">
            <StreakIcon className="size-6" />
          </span>
          <h1 data-part="cl/h1" className="type-display text-foreground max-md:sr-only">
            {t('nav.streak')}
          </h1>
        </div>
      </div>
      {ready ? (
        <dl data-part="stats" className={STATS_GRID}>
          <Figure part="stats/stat" value={t('stats.days', { count: model.figures.current })} label={t('stats.calendar.current')} />
          <Figure part="stats/stat-2" value={t('stats.days', { count: model.figures.longest })} label={t('stats.calendar.best')} />
          <Figure part="stats/stat-3" value={t('stats.days', { count: model.figures.inMonth })} label={t('stats.calendar.inMonth', { month: model.figures.month })} />
        </dl>
      ) : status === 'loading' ? (
        <div aria-hidden="true" className={STATS_GRID}>
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
        </div>
      ) : null}
    </div>
  )
  return (
    <StagePageShell
      launchState={status}
      band={band}
      bandClassName="px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-8"
      bodyClassName="gap-6 pt-6 md:pt-8"
    >
      {status === 'error' ? (
        <SectionSurface className="p-5 md:p-6">
          <Alert variant="destructive">
            <AlertDescription>{t('stats.failed')}</AlertDescription>
          </Alert>
        </SectionSurface>
      ) : !ready ? (
        <div aria-busy="true" className="grid gap-6 lg:grid-cols-12">
          <p role="status" className="sr-only type-meta">
            {t('common.loading')}
          </p>
          <SectionSurface className="flex flex-col gap-4 p-5 md:p-6 lg:col-span-7">
            <Skeleton aria-hidden="true" className="h-8 w-44" />
            <Skeleton aria-hidden="true" className="h-72 w-full" />
          </SectionSurface>
          <SectionSurface className="flex flex-col gap-4 p-5 md:p-6 lg:col-span-5">
            <Skeleton aria-hidden="true" className="h-6 w-40" />
            <Skeleton aria-hidden="true" className="h-28 w-full" />
          </SectionSurface>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <StreakCalendar model={model} onPrevious={onPrevious} onNext={onNext} onToday={onToday} onSelect={onSelect} onKey={onKey} className="lg:col-span-7" />
          <SectionSurface className="flex flex-col gap-6 p-5 md:p-6 lg:col-span-5">
            <StreakDayDetail detail={model.detail} />
            <p data-part="meta" className="border-t border-border pt-4 type-meta text-muted-foreground">
              {t('stats.calendar.rule')}
            </p>
          </SectionSurface>
        </div>
      )}
    </StagePageShell>
  )
}
