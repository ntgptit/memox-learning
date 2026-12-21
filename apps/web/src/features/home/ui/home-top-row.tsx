import { useT } from '@/shared/hooks/use-t'
import { AppLink, DaypartIcon, ProgressRing } from '@/shared/ui'

import type { GreetingKind } from '../domain/home-greeting'
import { HomeGoalCard } from './home-goal-card'
import type { HomeToday } from './home-view-types'

const PILL = 'inline-flex h-11 min-w-0 items-center gap-2 self-start rounded-full border border-border bg-card pr-4 pl-2.5 type-label text-foreground hover:bg-secondary md:self-center xl:hidden'

export function HomeTopRow({ greeting, today }: { greeting: { kind: GreetingKind; name: string | null }; today: HomeToday | null }) {
  const t = useT()
  return (
    <div data-part="band/toprow" className="flex flex-col gap-3 md:flex-row md:items-center">
      <p data-part="band/toprow/greet" className="flex min-w-0 items-center gap-2.5 text-muted-foreground type-heading md:mr-auto">
        <DaypartIcon part={greeting.kind} className="size-8 md:size-10" />
        <span className="min-w-0 truncate">
          {t(`home.greeting.${greeting.kind}`)}{' '}
          <span className="text-foreground">{greeting.name ?? t('home.greeting.fallbackName')}</span>
        </span>
      </p>
      {today === null ? null : (
        <>
          <AppLink to="/study/today" data-part="band/toprow/pill" data-chip="" className={PILL}>
            <ProgressRing value={today.percent} />
            <span className="sr-only md:not-sr-only">{t('home.top.today')}</span>{' '}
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
