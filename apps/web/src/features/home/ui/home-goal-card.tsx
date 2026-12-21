import { useT } from '@/shared/hooks/use-t'
import { AppLink, ProgressRing } from '@/shared/ui'

import type { HomeToday } from './home-view-types'

export function HomeGoalCard({ today }: { today: HomeToday }) {
  const t = useT()
  const due = Math.max(0, today.total - today.done)
  const note = today.total === 0 ? t('home.goal.none') : due === 0 ? t('home.goal.done') : t('home.goal.left', { count: due })
  return (
    <AppLink
      to="/study/today"
      data-part="band/goal"
      className="scheme-paper flex w-60 large-type:w-72 rotate-3 items-center gap-3.5 rounded-3xl bg-background/90 px-4 py-3 text-foreground shadow-glass backdrop-blur-md transition-colors hover:bg-background"
    >
      <ProgressRing value={today.percent} className="size-11" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-muted-foreground type-label">{t('home.goal.title')}</span>
        <span className="type-item tabular-nums">{t('home.top.todayCards', { done: today.done, total: today.total })}</span>
        <span className="text-muted-foreground type-meta">{note}</span>
      </span>
    </AppLink>
  )
}
