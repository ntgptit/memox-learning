import { PencilIcon, PlusIcon, RotateCcwIcon, Trash2Icon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, adminPageVariants } from '@/shared/ui'

import type { AdminCoinPlan } from '../domain/coin-plan'

export interface CoinPlansViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  plans: readonly AdminCoinPlan[]
  onRetry: () => void
  onAdd: () => void
  onEdit: (plan: AdminCoinPlan) => void
  onDelete: (plan: AdminCoinPlan) => void
  dialog: ReactNode
}

function PlanCard({ plan, onEdit, onDelete }: { plan: AdminCoinPlan; onEdit: () => void; onDelete: () => void }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const duration = plan.durationDays === null ? t('admin.premium.lifetime') : t('admin.premium.days', { days: formatNumber(plan.durationDays) })
  return (
    <li className="flex min-w-0 flex-col gap-4 rounded-3xl border border-border bg-surface-raised p-5 shadow-card-rest">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-balance type-heading text-foreground">{duration}</h2>
        <Badge variant={plan.isActive ? 'secondary' : 'outline'}>{t(plan.isActive ? 'admin.premium.onSale' : 'admin.premium.offSale')}</Badge>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="type-heading text-link tabular-nums">{formatNumber(plan.priceCoins)}</span>
        <span className="type-body text-muted-foreground">{t('admin.premium.coin')}</span>
      </p>
      <p className="flex flex-col gap-0.5 type-meta text-muted-foreground tabular-nums">
        <span>{plan.durationDays === null ? t('admin.premium.noExpiry') : t('admin.premium.perDay', { value: formatNumber(plan.priceCoins / plan.durationDays, { maximumFractionDigits: 1 }) })}</span>
        <span>{t('admin.premium.purchases', { count: plan.purchaseCount })}</span>
        <span className="break-words">{plan.name}</span>
        <span className="break-all">{plan.code}</span>
      </p>
      <ActionGroup className="gap-2">
        <Button variant="outline" size="sm" aria-label={t('admin.premium.edit', { name: plan.name })} onClick={onEdit}>
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.premium.editShort')}
        </Button>
        {plan.purchaseCount === 0 ? (
          <Button variant="ghost" size="sm" aria-label={t('admin.premium.delete.open', { name: plan.name })} onClick={onDelete}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            {t('admin.premium.delete.short')}
          </Button>
        ) : null}
      </ActionGroup>
    </li>
  )
}

export function CoinPlansView({ status, plans, onRetry, onAdd, onEdit, onDelete, dialog }: CoinPlansViewProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const onSale = plans.filter((plan) => plan.isActive).length
  const purchases = plans.reduce((sum, plan) => sum + plan.purchaseCount, 0)
  const coins = plans.reduce((sum, plan) => sum + plan.purchaseCount * plan.priceCoins, 0)
  return (
    <div className={adminPageVariants({ density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.premium.title')}</h1>
          <p className="max-w-2xl text-pretty type-meta text-muted-foreground">{t('admin.premium.description')}</p>
        </div>
        <Button onClick={onAdd}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.premium.add')}
        </Button>
      </header>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.premium.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : plans.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border px-5 py-10 text-center type-body text-muted-foreground">{t('admin.premium.empty')}</p>
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-3">
            {[
              { label: t('admin.premium.sum.onSale'), value: onSale },
              { label: t('admin.premium.sum.purchases'), value: purchases },
              { label: t('admin.premium.sum.coins'), value: coins },
            ].map((item) => (
              <div key={item.label} className="flex min-w-0 flex-col gap-0.5 border-l-2 border-primary/30 pl-4">
                <dt className="text-pretty type-meta text-muted-foreground">{item.label}</dt>
                <dd className="type-stat text-foreground tabular-nums">{formatNumber(item.value)}</dd>
              </div>
            ))}
          </dl>
          <ul aria-label={t('admin.premium.title')} className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} onEdit={() => onEdit(plan)} onDelete={() => onDelete(plan)} />
            ))}
          </ul>
        </>
      )}
      {dialog}
    </div>
  )
}
