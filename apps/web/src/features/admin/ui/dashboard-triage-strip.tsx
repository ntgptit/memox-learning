import { CheckCircle2Icon, ChevronRightIcon, CircleAlertIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, sectionSurfaceClassName } from '@/shared/ui'

import type { QueueItem, QueueTone, TriageItemId } from '../domain/dashboard-queue'

const TRIAGE_LINK: Readonly<Record<TriageItemId, { to: string; search?: Record<string, string>; label: MessageId }>> = {
  deviceErrors: { to: '/admin/logs', search: { level: 'error' }, label: 'admin.dash.q.deviceErrors' },
  deviceWarnings: { to: '/admin/logs', label: 'admin.dash.q.deviceWarnings' },
  supportWaiting: { to: '/admin/support', label: 'admin.dash.q.supportWaiting' },
  commentsReported: { to: '/admin/stories/comments', label: 'admin.dash.q.commentsReported' },
  examReportsOpen: { to: '/admin/exams', label: 'admin.dash.q.examReportsOpen' },
  questionsInReview: { to: '/admin/exams', label: 'admin.dash.q.questionsInReview' },
  examsDraft: { to: '/admin/exams', search: { state: 'draft' }, label: 'admin.dash.q.examsDraft' },
  ebooksDraft: { to: '/admin/ebooks', label: 'admin.dash.q.ebooksDraft' },
  mediaDraft: { to: '/admin/content/media', search: { state: 'draft' }, label: 'admin.dash.q.mediaDraft' },
  accountsDeactivated: { to: '/admin/users', search: { status: 'deactivated' }, label: 'admin.dash.q.accountsDeactivated' },
}

const TONE_BADGE: Readonly<Record<QueueTone, string>> = {
  danger: 'bg-destructive-muted text-destructive',
  warn: 'bg-accent text-accent-foreground',
  neutral: 'bg-secondary text-muted-foreground',
}

export function DashboardTriageStrip({ items }: { items: readonly QueueItem<TriageItemId>[] }) {
  const t = useT()
  const { formatNumber } = useIntl()

  if (items.length === 0) {
    return (
      <section aria-labelledby="dash-queue" data-part="queue" className="min-w-0">
        <h2 id="dash-queue" className="sr-only type-heading">
          {t('admin.dash.queueTitle')}
        </h2>
        <div
          role="status"
          className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-success/25 bg-success-muted px-4 py-2.5 text-success"
        >
          <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
          <span className="type-label text-success">{t('admin.dash.queueEmpty')}</span>
          <span className="type-meta text-muted-foreground">{t('admin.dash.queueEmptyHint')}</span>
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="dash-queue" data-part="queue" className="flex min-w-0 flex-col gap-3">
      <h2 id="dash-queue" className="type-heading text-foreground">
        {t('admin.dash.queueTitle')}
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => {
          const link = TRIAGE_LINK[item.id]
          const hint =
            item.id === 'deviceErrors'
              ? t('admin.dash.q.deviceErrorsHint', { warnings: formatNumber(item.warnings) })
              : item.id === 'deviceWarnings'
                ? t('admin.dash.q.last24h')
                : null
          return (
            <li key={item.id} className="min-w-0">
              <AppLink
                to={link.to}
                search={link.search}
                data-part={`queue/${item.id}`}
                className={sectionSurfaceClassName({
                  density: 'compact',
                  radius: 'lg',
                  className: 'flex h-full min-w-0 items-center gap-3 motion-safe:transition-colors hover:bg-secondary/60',
                })}
              >
                <span className={cn('inline-flex min-w-10 shrink-0 items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 type-item tabular-nums', TONE_BADGE[item.tone])}>
                  {item.tone === 'danger' ? <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" /> : null}
                  {formatNumber(item.count)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-pretty type-label text-foreground">{t(link.label, { count: item.count })}</span>
                  {hint === null ? null : <span className="text-pretty type-meta text-muted-foreground">{hint}</span>}
                </span>
                <ChevronRightIcon aria-hidden="true" className={cn('size-4 shrink-0', item.tone === 'danger' ? 'text-destructive' : 'text-link')} />
              </AppLink>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
