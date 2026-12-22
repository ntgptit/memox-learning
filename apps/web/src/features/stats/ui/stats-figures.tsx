import { useIntl } from 'react-intl'

import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

import { studyTimeParts } from '../domain/stats-period'
import type { StatsModel } from '../screens/stats-model'

function useStudyTimeText(): (ms: number) => string {
  const t = useT()
  return (ms: number) => {
    const { hours, minutes } = studyTimeParts(ms)
    if (hours === 0) return t('stats.time.m', { minutes })
    return minutes === 0 ? t('stats.time.h', { hours }) : t('stats.time.hm', { hours, minutes })
  }
}

function timeLabelId(change: number | null): MessageId {
  if (change === null) return 'stats.figure.time'
  const rounded = Math.round(change * 100)
  if (rounded > 0) return 'stats.figure.timeMore'
  return rounded < 0 ? 'stats.figure.timeLess' : 'stats.figure.timeSame'
}

function Figure({ value, label, part }: { value: string; label: string; part: string }) {
  return (
    <div data-part={part} className="flex min-w-0 flex-col-reverse justify-end gap-1 rounded-2xl border border-border bg-card px-3.5 py-3 md:px-4 md:py-3.5">
      <dt data-part={`${part}/span`} className="text-balance type-meta text-muted-foreground">
        {label}
      </dt>
      <dd data-part={`${part}/b`} className="type-stat text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  )
}

export function StatsFigures({ figures, period }: { figures: StatsModel['figures']; period: number }) {
  const t = useT()
  const intl = useIntl()
  const timeText = useStudyTimeText()
  const percent = (fraction: number) => t('stats.percent', { value: Math.abs(fraction) * 100 })
  const periodText = t('stats.weeks', { count: period })
  const timeLabel = t(timeLabelId(figures.change), { period: periodText, percent: figures.change === null ? '' : percent(figures.change) })
  return (
    <dl data-part="stats" aria-label={t('stats.figures', { period: periodText })} className="grid grid-cols-2 gap-2.5 large-type:max-sm:grid-cols-1 md:gap-4 lg:grid-cols-4">
      <Figure part="stats/stat" value={timeText(figures.studyMs)} label={timeLabel} />
      <Figure part="stats/stat-2" value={intl.formatNumber(figures.reviews)} label={t('stats.figure.reviews')} />
      <Figure part="stats/stat-3" value={intl.formatNumber(figures.learned)} label={t('stats.figure.learned')} />
      <Figure part="stats/stat-4" value={figures.recall === null ? t('stats.recallNone') : percent(figures.recall)} label={t('stats.figure.recall')} />
    </dl>
  )
}
