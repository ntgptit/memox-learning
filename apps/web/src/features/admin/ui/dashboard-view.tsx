import { ChevronRightIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { ActionGroup, adminPageVariants, AppLink } from '@/shared/ui'

import type { DashboardStats } from '../data/dashboard-reader'
import type { DashboardKpi } from '../domain/dashboard-metrics'
import type { QueueItem, TriageItemId } from '../domain/dashboard-queue'

import { DashboardChart } from './dashboard-chart'
import { DashboardKpiGrid } from './dashboard-kpi-grid'
import { DashboardRecentPanel } from './dashboard-recent-panel'
import { DashboardTriageStrip } from './dashboard-triage-strip'

export interface DashboardViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  stats: DashboardStats | null
  triage: readonly QueueItem<TriageItemId>[]
  kpis: readonly DashboardKpi[]
  onRefresh: () => void
}

const QUICK_LINKS: readonly { to: string; label: MessageId }[] = [
  { to: '/admin/users', label: 'admin.nav.users' },
  { to: '/admin/exams', label: 'admin.nav.exams' },
  { to: '/admin/logs', label: 'admin.nav.logs' },
]

function ContentSection({ stats }: { stats: DashboardStats }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const items: { label: MessageId; value: number; hint?: string }[] = [
    { label: 'admin.dash.decks', value: stats.decksTotal },
    { label: 'admin.dash.cards', value: stats.cardsTotal, hint: t('admin.dash.cardsNew', { count: formatNumber(stats.cardsNew30d) }) },
    { label: 'admin.dash.sessions', value: stats.sessions30d },
    { label: 'admin.dash.kpi.ebookReads', value: stats.ebookReads7d },
  ]
  return (
    <section aria-labelledby="dash-content" data-part="content" className="flex min-w-0 flex-col gap-6 rounded-3xl border border-border bg-surface-raised p-4 shadow-card-rest md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="dash-content" className="type-item text-foreground">
          {t('admin.dash.contentTitle')}
        </h2>
        <nav aria-label={t('admin.dash.quickLinks')}>
          <ActionGroup className="gap-x-5 gap-y-1">
            {QUICK_LINKS.map((link) => (
              <AppLink key={link.to} to={link.to} className="inline-flex min-h-11 items-center gap-1 rounded-md type-label text-link">
                {t(link.label)}
                <ChevronRightIcon aria-hidden="true" className="size-4" />
              </AppLink>
            ))}
          </ActionGroup>
        </nav>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 flex-col gap-0.5 border-l-2 border-primary/30 pl-3.5">
            <dt className="text-pretty type-meta text-muted-foreground">{glueLastWord(t(item.label))}</dt>
            <dd className="type-stat text-foreground tabular-nums">{formatNumber(item.value)}</dd>
            {item.hint === undefined ? null : <dd className="text-pretty type-meta text-muted-foreground">{item.hint}</dd>}
          </div>
        ))}
      </dl>
    </section>
  )
}

export function DashboardView({ status, stats, triage, kpis, onRefresh }: DashboardViewProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const computedAt = stats === null ? null : formatDate(stats.computedAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric', year: 'numeric' })

  return (
    <div className={adminPageVariants({ measure: 'standard', spacing: 'relaxed' })}>
      <header data-part="ph" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.dash.title')}</h1>
          {computedAt === null ? null : <p className="type-meta text-muted-foreground">{t('admin.dash.computedAt', { date: computedAt })}</p>}
        </div>
        <Button variant="outline" size="sm" onClick={onRefresh} disabled={status === 'loading'}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.dash.refresh')}
        </Button>
      </header>

      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-6">
          <Skeleton className="h-14 w-full" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Skeleton className="h-72 lg:col-span-8" />
            <Skeleton className="h-72 lg:col-span-4" />
          </div>
        </div>
      ) : status === 'error' || status === 'offline' || stats === null ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.dash.loadFailed')}</AlertTitle>
          <AlertDescription>{t('admin.dash.loadFailedHint')}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRefresh}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <>
          <DashboardTriageStrip items={triage} />
          <DashboardKpiGrid kpis={kpis} stats={stats} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="min-w-0 lg:col-span-8">
              <DashboardChart days={stats.daily} />
            </div>
            <div className="min-w-0 lg:col-span-4">
              <DashboardRecentPanel items={stats.recentItems} />
            </div>
          </div>
          <ContentSection stats={stats} />
        </>
      )}
    </div>
  )
}
