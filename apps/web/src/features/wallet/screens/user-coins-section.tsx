import { useCallback, useState } from 'react'
import { useIntl } from 'react-intl'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { errorCode } from '@/shared/errors/error-code'
import { usePagedList } from '@/shared/hooks/use-paged-list'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { adjustCoins, COIN_TRANSACTION_PAGE_SIZE, getUserWallet, grantPremium, listCoinTransactions, revokePremium } from '../data/coin-admin'
import type { CoinDirection } from '../domain/coin-adjustment'
import { CoinAdjustDialog } from '../ui/coin-adjust-dialog'
import { PremiumGrantDialog, type PremiumGrant } from '../ui/premium-grant-dialog'
import { PremiumRevokeDialog } from '../ui/premium-revoke-dialog'
import { UserCoinsView } from '../ui/user-coins-view'

const log = createLogger('admin-coins')

function refusalKey(error: unknown) {
  const code = errorCode(error)
  if (code === '42501') return 'admin.coins.failed.forbidden' as const
  if (code === '23514') return 'admin.coins.failed.balance' as const
  return 'admin.coins.adjustFailed' as const
}

type PremiumAction = 'grant' | 'revoke'

function premiumRefusalKey(kind: PremiumAction, error: unknown) {
  const code = errorCode(error)
  if (code === '42501') return 'admin.coins.premiumForbidden' as const
  if (kind === 'grant') return code === '23514' ? ('admin.coins.grant.failed.state' as const) : ('admin.coins.grant.failed' as const)
  return code === '23514' ? ('admin.coins.revoke.failed.state' as const) : ('admin.coins.revoke.failed' as const)
}

export function UserCoinsSection({ userId, canAdjustCoins, canGrantPremium }: { userId: string; canAdjustCoins: boolean; canGrantPremium: boolean }) {
  const t = useT()
  const toast = useToast()
  const { formatNumber } = useIntl()
  const readWallet = useCallback((client: Parameters<typeof getUserWallet>[0]) => getUserWallet(client, userId), [userId])
  const { state: wallet, reload: reloadWallet } = useServerRead(readWallet, 'the wallet')
  const readPage = useCallback(
    (offset: number) => {
      const client = getSupabaseClient()
      return client === null ? Promise.reject(new Error('no Supabase client')) : listCoinTransactions(client, userId, offset)
    },
    [userId],
  )
  const ledger = usePagedList(readPage, COIN_TRANSACTION_PAGE_SIZE, log)
  const [dialog, setDialog] = useState<{ requestId: string; direction: CoinDirection } | null>(null)
  const [pending, setPending] = useState(false)
  const [premiumDialog, setPremiumDialog] = useState<{ requestId: string; kind: PremiumAction } | null>(null)

  const reload = () => {
    reloadWallet()
    ledger.reload()
  }

  const submit = (delta: number, reason: string) => {
    const client = getSupabaseClient()
    if (client === null || dialog === null) return
    setPending(true)
    adjustCoins(client, { userId, delta, reason, requestId: dialog.requestId })
      .then(
        (balance) => {
          toast.add({ title: t('admin.coins.adjusted', { balance: formatNumber(balance) }), type: 'success' })
          setDialog(null)
          reload()
        },
        (error: unknown) => {
          log.warn('adjusting coins failed', error)
          toast.add({ title: t(refusalKey(error)), type: 'error', priority: 'high' })
        },
      )
      .finally(() => setPending(false))
  }

  const changePremium = (run: (requestId: string) => Promise<unknown>) => {
    if (premiumDialog === null) return
    const { kind, requestId } = premiumDialog
    setPending(true)
    run(requestId)
      .then(
        () => {
          toast.add({ title: t(kind === 'grant' ? 'admin.coins.grant.done' : 'admin.coins.revoke.done'), type: 'success' })
          setPremiumDialog(null)
          reload()
        },
        (error: unknown) => {
          log.warn(`${kind === 'grant' ? 'granting' : 'revoking'} Premium failed`, error)
          toast.add({ title: t(premiumRefusalKey(kind, error)), type: 'error', priority: 'high' })
        },
      )
      .finally(() => setPending(false))
  }
  const grant = (input: PremiumGrant) => {
    const client = getSupabaseClient()
    if (client !== null) changePremium((requestId) => grantPremium(client, { userId, ...input, requestId }))
  }
  const revoke = (reason: string) => {
    const client = getSupabaseClient()
    if (client !== null) changePremium((requestId) => revokePremium(client, { userId, reason, requestId }))
  }
  const closePremium = (open: boolean) => {
    if (!open) setPremiumDialog(null)
  }

  return (
    <>
      <UserCoinsView
        wallet={wallet}
        transactions={ledger.state}
        canAdjustCoins={canAdjustCoins}
        canGrantPremium={canGrantPremium}
        onAdjust={(direction) => setDialog({ requestId: crypto.randomUUID(), direction })}
        onGrantPremium={() => setPremiumDialog({ requestId: crypto.randomUUID(), kind: 'grant' })}
        onRevokePremium={() => setPremiumDialog({ requestId: crypto.randomUUID(), kind: 'revoke' })}
        onLoadMore={ledger.loadMore}
        onRetry={reload}
      />
      {dialog !== null && wallet.status === 'ready' ? (
        <CoinAdjustDialog key={dialog.requestId} open direction={dialog.direction} balance={wallet.value.balance} pending={pending} onOpenChange={(open) => !open && setDialog(null)} onSubmit={submit} />
      ) : null}
      {premiumDialog?.kind === 'grant' && wallet.status === 'ready' ? (
        <PremiumGrantDialog key={premiumDialog.requestId} open premiumUntil={wallet.value.premiumUntil} pending={pending} onOpenChange={closePremium} onSubmit={grant} />
      ) : null}
      {premiumDialog?.kind === 'revoke' ? <PremiumRevokeDialog key={premiumDialog.requestId} open pending={pending} onOpenChange={closePremium} onConfirm={revoke} /> : null}
    </>
  )
}
