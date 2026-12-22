import { CalendarDaysIcon, ChevronRightIcon, TrophyIcon, type LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { StatsModel } from '../screens/stats-model'

const ROW_LINK = '-mx-2 flex min-h-18 min-w-0 items-center gap-4 rounded-2xl px-2 py-3.5 motion-safe:transition-colors hover:bg-muted/60 md:-mx-3 md:px-3'

const TILE = {
  progress: 'bg-pillar-progress text-pillar-progress-foreground',
  award: 'bg-pillar-award text-pillar-award-foreground',
} as const

function RowContent({ part, icon: Icon, tone, title, detail }: { part: string; icon: LucideIcon; tone: keyof typeof TILE; title: string; detail: string }) {
  return (
    <>
      <span data-part={`${part}/rlead`} className="shrink-0">
        <span aria-hidden="true" data-part={`${part}/rlead/lic`} className={cn('grid size-11 place-items-center rounded-xl', TILE[tone])}>
          <Icon className="size-5" />
        </span>
      </span>
      <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span data-part={`${part}/rb/tt`} className="type-item text-foreground">
          {title}
        </span>
        <span data-part={`${part}/rb/st`} className="type-meta text-muted-foreground">
          {detail}
        </span>
      </span>
      <span data-part={`${part}/end`} className="shrink-0">
        <ChevronRightIcon aria-hidden="true" data-part={`${part}/end/go`} className="size-5 text-link" />
      </span>
    </>
  )
}

function Rows(props: ComponentProps<'ul'>) {
  return <ul className="divide-y divide-border" {...props} />
}

export function StatsLinks({ streak, exams }: { streak: StatsModel['streak']; exams: StatsModel['exams'] }) {
  const t = useT()
  const examDetail =
    exams?.latest == null
      ? ''
      : t('stats.links.examDetail', { count: exams.count, score: exams.latest.score, max: exams.latest.max }) +
        (exams.change === null || exams.change === 0 ? '' : t(exams.change > 0 ? 'stats.links.examUp' : 'stats.links.examDown', { points: Math.abs(exams.change) }))
  return (
    <SectionSurface as="section" slot="stats-links-card" aria-labelledby="stats-links-title" className="@container flex h-full flex-col gap-4 p-5 md:p-6">
      <div data-part="sec-2/g2/sh-2">
        <h2 id="stats-links-title" data-part="sec-2/g2/sh-2/h2" className="type-heading text-foreground">
          {t('stats.links.title')}
        </h2>
      </div>
      <Rows data-part="sec-2/g2/rows">
        <li className="min-w-0">
          <AppLink to="/stats/streak" data-part="sec-2/g2/rows/row" className={ROW_LINK}>
            <RowContent
              part="sec-2/g2/rows/row"
              icon={CalendarDaysIcon}
              tone="progress"
              title={t('stats.links.streakTitle', { count: streak.current })}
              detail={t('stats.links.streakDetail', { best: streak.longest, month: streak.daysInMonth })}
            />
          </AppLink>
        </li>
        {exams === null ? null : (
          <li className="min-w-0">
            <AppLink to="/exams/history" data-part="sec-2/g2/rows/row-2" className={ROW_LINK}>
              <RowContent part="sec-2/g2/rows/row-2" icon={TrophyIcon} tone="award" title={t('stats.links.examTitle')} detail={examDetail} />
            </AppLink>
          </li>
        )}
      </Rows>
    </SectionSurface>
  )
}
