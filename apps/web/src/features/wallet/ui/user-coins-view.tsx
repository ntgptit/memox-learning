import { CircleXIcon, CrownIcon, MinusIcon, PlusIcon, RotateCcwIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import type { PagedListState } from '@/shared/hooks/use-paged-list'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import type { ServerRead } from '@/infrastructure/supabase/use-server-read'

import type { AdminCoinTransaction, AdminWallet } from '../data/coin-admin'
import type { CoinDirection } from '../domain/coin-adjustment'
import { ActionGroup, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

export interface UserCoinsViewProps {
  wallet: ServerRead<AdminWallet>
  transactions: PagedListState<AdminCoinTransaction>
  canAdjustCoins: boolean
  canGrantPremium: boolean
  onAdjust: (direction: CoinDirection) => void
  onGrantPremium: () => void
  onRevokePremium: () => void
  onLoadMore: () => void
  onRetry: () => void
}

function PremiumState({ wallet }: { wallet: AdminWallet }) {
  const t = useT()
  const { formatDate } = useIntl()
  if (!wallet.isPremium) return <Badge variant="secondary">{t('admin.coins.premiumNone')}</Badge>
  const label = wallet.isLifetime || wallet.premiumUntil === null ? t('admin.coins.premiumLifetime') : t('admin.coins.premiumUntil', { date: formatDate(wallet.premiumUntil, { dateStyle: 'short' }) })
  return <Badge variant="success">{label}</Badge>
}

function LedgerRow({ row }: { row: AdminCoinTransaction }) {
  const t = useT()
  const { formatDate, formatNumber } = useIntl()
  const plan = row.durationDays === null ? t('admin.coins.planLifetime') : t('admin.coins.planDays', { days: row.durationDays })
  const title = row.kind === 'plan_purchase' ? t('admin.coins.kind.plan_purchase', { plan }) : t(`admin.coins.kind.${row.kind}`)
  const credit = row.delta > 0
  return (
    <li className="flex min-w-0 flex-col gap-1 px-4 py-3 md:px-5">
      <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4">
        <span className="max-w-full type-item text-foreground">{title}</span>
        <span className={cn('shrink-0 type-item tabular-nums', credit ? 'text-success' : 'text-foreground')}>
          {credit ? '+' : '−'}
          {formatNumber(Math.abs(row.delta))}
        </span>
      </span>
      <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 type-meta text-muted-foreground">
        <span>{formatDate(row.createdAt, { dateStyle: 'short', timeStyle: 'short' })}</span>
        <span className="tabular-nums">{t('admin.coins.balanceAfter', { balance: formatNumber(row.balanceAfter) })}</span>
      </span>
      {row.reason === null ? null : <span className="text-pretty break-words type-body text-foreground">{row.reason}</span>}
      {row.actorEmail === null || row.kind === 'plan_purchase' ? null : <span className="break-all type-meta text-muted-foreground">{t('admin.coins.by', { email: row.actorEmail })}</span>}
    </li>
  )
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <Alert variant="destructive">
      <AlertTitle>{t('admin.coins.loadFailed')}</AlertTitle>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('common.retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}

function Ledger({ state, onLoadMore, onRetry }: { state: PagedListState<AdminCoinTransaction>; onLoadMore: () => void; onRetry: () => void }) {
  const t = useT()
  if (state.status === 'loading') return <Skeleton role="status" aria-label={t('common.loading')} className="h-24" />
  if (state.status === 'error') return <LoadFailed onRetry={onRetry} />
  if (state.rows.length === 0) return <p className="type-body text-muted-foreground">{t('admin.coins.historyEmpty')}</p>
  return (
    <div className="flex min-w-0 flex-col items-start gap-3">
      <ul
        aria-label={t('admin.coins.history')}
        data-slot="section-surface"
        data-surface="raised"
        className={sectionSurfaceClassName({ density: 'flush', className: 'flex w-full min-w-0 flex-col divide-y divide-border overflow-hidden' })}
      >
        {state.rows.map((row) => (
          <LedgerRow key={row.id} row={row} />
        ))}
      </ul>
      {state.hasMore ? (
        <Button variant="outline" size="sm" disabled={state.loadingMore} onClick={onLoadMore}>
          {state.loadingMore ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.coins.loadMore')}
        </Button>
      ) : null}
    </div>
  )
}

export function UserCoinsView({ wallet, transactions, canAdjustCoins, canGrantPremium, onAdjust, onGrantPremium, onRevokePremium, onLoadMore, onRetry }: UserCoinsViewProps) {
  const t = useT()
  return (
    <section aria-labelledby="user-coins" className="flex min-w-0 flex-col gap-4">
      <h2 id="user-coins" className="text-balance type-heading text-foreground">
        {t('admin.coins.title')}
      </h2>
      {wallet.status === 'loading' ? <Skeleton role="status" aria-label={t('common.loading')} className="h-24" /> : null}
      {wallet.status === 'error' ? <LoadFailed onRetry={onRetry} /> : null}
      {wallet.status === 'ready' ? (
        <>
          <SectionSurface className="flex flex-col items-start gap-4">
            <dl className="flex min-w-0 flex-wrap items-end gap-x-8 gap-y-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="type-meta text-muted-foreground">{t('admin.coins.balance')}</dt>
                <dd className="type-stat text-foreground tabular-nums">{t('admin.coins.unit', { amount: wallet.value.balance })}</dd>
              </div>
              <div className="flex min-w-0 flex-col items-start gap-1">
                <dt className="type-meta text-muted-foreground">{t('admin.coins.premium')}</dt>
                <dd>
                  <PremiumState wallet={wallet.value} />
                </dd>
              </div>
            </dl>
            {canAdjustCoins || canGrantPremium ? (
              <ActionGroup className="gap-2">
                {canAdjustCoins ? (
                  <>
                    <Button variant="outline" size="sm" onClick={() => onAdjust('credit')}>
                      <PlusIcon data-icon="inline-start" aria-hidden="true" />
                      {t('admin.coins.credit')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onAdjust('debit')}>
                      <MinusIcon data-icon="inline-start" aria-hidden="true" />
                      {t('admin.coins.debit')}
                    </Button>
                  </>
                ) : null}
                {canGrantPremium ? (
                  <>
                    <Button variant="outline" size="sm" disabled={wallet.value.isLifetime} onClick={onGrantPremium}>
                      <CrownIcon data-icon="inline-start" aria-hidden="true" />
                      {t('admin.coins.grant.open')}
                    </Button>
                    {wallet.value.isPremium ? (
                      <Button variant="outline" size="sm" onClick={onRevokePremium}>
                        <CircleXIcon data-icon="inline-start" aria-hidden="true" />
                        {t('admin.coins.revoke.open')}
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </ActionGroup>
            ) : null}
          </SectionSurface>
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className="type-item text-foreground">{t('admin.coins.history')}</h3>
            <Ledger state={transactions} onLoadMore={onLoadMore} onRetry={onRetry} />
          </div>
        </>
      ) : null}
    </section>
  )
}
