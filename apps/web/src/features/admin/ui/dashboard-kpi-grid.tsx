import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { sectionSurfaceClassName } from '@/shared/ui'

import type { DashboardStats } from '../data/dashboard-reader'
import type { DashboardKpi, DeltaDirection } from '../domain/dashboard-metrics'

const KPI_LABEL: Readonly<Record<DashboardKpi['id'], MessageId>> = {
  learnersActive: 'admin.dash.activeLearners',
  accountsNew: 'admin.dash.kpi.accountsNew',
  sessions: 'admin.dash.kpi.sessions',
  examAttempts: 'admin.dash.kpi.examAttempts',
  ebookReads: 'admin.dash.kpi.ebookReads',
}

const DELTA_TONE: Readonly<Record<DeltaDirection, string>> = {
  up: 'bg-success-muted text-success',
  down: 'bg-destructive-muted text-destructive',
  flat: 'bg-secondary text-muted-foreground',
}

function DeltaPill({ kpi }: { kpi: DashboardKpi }) {
  const t = useT()
  const { delta } = kpi
  if (delta === null) return null
  const text =
    delta.percent === null
      ? t('admin.dash.kpi.deltaNew')
      : delta.percent > 0
        ? `+${delta.percent}%`
        : `${delta.percent}%`
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 type-label tabular-nums', DELTA_TONE[delta.direction])}>
      {delta.direction === 'up' ? (
        <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
      ) : delta.direction === 'down' ? (
        <ArrowDownRightIcon aria-hidden="true" className="size-3.5" />
      ) : (
        <MinusIcon aria-hidden="true" className="size-3.5" />
      )}
      {text}
    </span>
  )
}

export function DashboardKpiGrid({ kpis, stats }: { kpis: readonly DashboardKpi[]; stats: DashboardStats }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const primaryKpis = kpis.slice(0, 4)

  return (
    <section aria-labelledby="dash-kpi" data-part="learners" className="flex min-w-0 flex-col gap-3">
      <h2 id="dash-kpi" className="sr-only type-heading">
        {t('admin.dash.kpiTitle')}
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {primaryKpis.map((kpi) => {
          const hint =
            kpi.id === 'learnersActive'
              ? t('admin.dash.activeHint', { today: formatNumber(stats.learnersActiveToday), month: formatNumber(stats.learnersActive30d) })
              : kpi.previous === null
                ? null
                : t('admin.dash.kpi.prev7d', { count: formatNumber(kpi.previous) })
          return (
            <li key={kpi.id} data-slot="section-surface" data-surface="raised" className={sectionSurfaceClassName({ density: 'compact', radius: 'lg', className: 'flex h-full min-w-0 flex-col justify-between gap-2' })}>
              <div className="flex items-start justify-between gap-2">
                <span className="text-pretty type-meta text-muted-foreground">{t(KPI_LABEL[kpi.id])}</span>
                <DeltaPill kpi={kpi} />
              </div>
              <div className="flex flex-col gap-0.5">
                <p className="type-stat text-foreground tabular-nums">{formatNumber(kpi.value)}</p>
                {hint === null ? null : <p className="text-pretty type-meta text-muted-foreground">{hint}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
