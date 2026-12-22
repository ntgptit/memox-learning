import { parseISO } from 'date-fns/parseISO'
import { useIntl } from 'react-intl'

import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink } from '@/shared/ui'

import type { StreakDayDetail as Detail } from '../screens/streak-model'

export function StreakDayDetail({ detail }: { detail: Detail }) {
  const t = useT()
  const intl = useIntl()
  const short = (day: string) => intl.formatDate(parseISO(day), { day: 'numeric', month: 'numeric' })
  const heading = intl.formatDate(parseISO(detail.day), { weekday: 'long', day: 'numeric', month: 'long' })
  const studied = detail.studied
  const rows: readonly (readonly [string, string])[] =
    studied === null
      ? []
      : [
          [t('stats.calendar.answers'), intl.formatNumber(studied.answers)],
          [t('stats.calendar.minutes'), intl.formatNumber(studied.minutes)],
          ...(studied.exam ? ([[t('stats.calendar.examRow'), t('stats.calendar.yes')]] as const) : []),
          [t('stats.calendar.runRow'), t('stats.calendar.runValue', { count: studied.run.days, first: short(studied.run.first), last: short(studied.run.last) })],
        ]
  return (
    <section aria-labelledby="streak-day-title" aria-live="polite" data-part="day" className="flex flex-col gap-3">
      <h2 id="streak-day-title" data-part="day/h2" className="type-heading text-foreground first-letter:uppercase">
        {heading}
      </h2>
      {studied === null ? (
        <div className="flex flex-col gap-3">
          <p className="type-body text-muted-foreground">{t(detail.today ? 'stats.calendar.noneToday' : 'stats.calendar.none')}</p>
          {detail.today ? (
            <AppLink to="/study/today" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'w-fit' })}>
              {t('stats.calendar.studyTodayAction')}
            </AppLink>
          ) : null}
        </div>
      ) : (
        <dl className="divide-y divide-border">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-1 last:pb-1">
              <dt className="type-body text-muted-foreground">{glueLastWord(label)}</dt>
              <dd className="shrink-0 whitespace-nowrap type-item text-foreground tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
