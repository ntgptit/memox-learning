import { useT } from '@/shared/hooks/use-t'
import { AppLink, DaypartIcon, ProgressRing } from '@/shared/ui'

import type { GreetingKind } from '../domain/home-greeting'
import { HomeGoalCard } from './home-goal-card'
import type { HomeToday } from './home-view-types'

const PILL = 'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-card pr-3.5 pl-2 type-label text-foreground hover:bg-secondary md:pr-4 md:pl-2.5 xl:hidden'

export function HomeTopRow({ greeting, today }: { greeting: { kind: GreetingKind; name: string | null }; today: HomeToday | null }) {
  const t = useT()
  return (
    <div data-part="band/toprow" className="flex flex-row items-center justify-between gap-2 large-type:max-md:flex-wrap md:gap-3">
      <p data-part="band/toprow/greet" className="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground large-type:max-md:flex-auto md:mr-auto md:gap-2.5">
        <DaypartIcon part={greeting.kind} className="size-7 shrink-0 md:size-9" />
        <span className="flex min-w-0 flex-col md:block md:truncate">
          <span className="truncate type-label md:type-heading">{t(`home.greeting.${greeting.kind}`)}</span>{' '}
          <span className="truncate type-heading text-foreground">{greeting.name ?? t('home.greeting.fallbackName')}</span>
        </span>
      </p>
      {today === null ? null : (
        <>
          <AppLink to="/study/today" data-part="band/toprow/pill" data-chip="" className={PILL}>
            <ProgressRing value={today.percent} />
            <span className="sr-only md:not-sr-only large-type:max-lg:sr-only">{t('home.top.today')}</span>{' '}
            {t('home.top.todayCards', { done: today.done, total: today.total })}
          </AppLink>
          <div className="hidden shrink-0 xl:block">
            <HomeGoalCard today={today} />
          </div>
        </>
      )}
    </div>
  )
}
