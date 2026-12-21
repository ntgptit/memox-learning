import { ChevronLeftIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, StreakIcon } from '@/shared/ui'

import type { StreakModel } from '../screens/streak-model'

import { STATS_BACK_LINK, STATS_BENTO_CARD, STATS_PAGE_SHELL, StatsFramedLoading, StatsStageFrame } from './stats-blocks'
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

function Figure({ value, label, part }: { value: string; label: string; part: string }) {
  return (
    <div data-part={part} className="flex min-w-0 flex-col-reverse justify-between gap-1 rounded-2xl border border-border bg-card p-3 md:p-4">
      <dt data-part={`${part}/span`} className="type-meta text-muted-foreground">
        {label}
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
  return (
    <div className={STATS_PAGE_SHELL}>
      <StatsStageFrame>
        <div className="flex flex-col gap-5 md:gap-6">
          <div className="flex flex-col gap-2">
            <AppLink to="/stats" data-part="more" className={STATS_BACK_LINK}>
              <ChevronLeftIcon aria-hidden="true" data-part="more/i" className="size-4" />
              {t('nav.area.progress')}
            </AppLink>
            <div data-part="cl" className="flex items-center gap-4">
              <span aria-hidden="true" data-part="cl/lic" className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border bg-card md:size-12">
                <StreakIcon className="size-6" />
              </span>
              <h1 data-part="cl/h1" className="type-display text-foreground max-md:sr-only">
                {t('nav.streak')}
              </h1>
            </div>
          </div>
          {ready ? (
            <dl data-part="stats" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 max-sm:*:last:odd:col-span-2 md:gap-4 large-type:max-md:grid-cols-2 large-type:max-md:*:last:odd:col-span-2">
              <Figure part="stats/stat" value={t('stats.days', { count: model.figures.current })} label={t('stats.calendar.current')} />
              <Figure part="stats/stat-2" value={t('stats.days', { count: model.figures.longest })} label={t('stats.calendar.best')} />
              <Figure part="stats/stat-3" value={t('stats.days', { count: model.figures.inMonth })} label={t('stats.calendar.inMonth', { month: model.figures.month })} />
            </dl>
          ) : null}
        </div>
      </StatsStageFrame>
      {status === 'error' ? (
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          <div className={STATS_BENTO_CARD}>
            <Alert variant="destructive">
              <AlertDescription>{t('stats.failed')}</AlertDescription>
            </Alert>
          </div>
        </div>
      ) : !ready ? (
        <StatsFramedLoading label={t('common.loading')} blocks="streak" />
      ) : (
        <div className="mx-auto grid w-full max-w-312 gap-6 px-4 pt-6 md:px-6 md:pt-8 lg:grid-cols-12">
          <StreakCalendar model={model} onPrevious={onPrevious} onNext={onNext} onToday={onToday} onSelect={onSelect} onKey={onKey} className="lg:col-span-7" />
          <div className={cn(STATS_BENTO_CARD, 'flex min-w-0 flex-col gap-6 lg:col-span-5')}>
            <StreakDayDetail detail={model.detail} />
            <p data-part="meta" className="border-t border-border pt-4 type-meta text-muted-foreground">
              {t('stats.calendar.rule')}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
