import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { errorCode } from '@/shared/errors/error-code'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { deleteCoinPlan, saveCoinPlan, type AdminCoinPlan } from '../data/coin-admin'
import { checkCoinPlanDraft, draftFromPlan, emptyCoinPlanDraft, type CoinPlanDraft, type CoinPlanProblem } from '../domain/coin-plan-draft'
import { useCoinPlans } from '../hooks/use-coin-plans'
import { CoinPlanDeleteDialog } from '../ui/coin-plan-delete-dialog'
import { CoinPlanDialog } from '../ui/coin-plan-dialog'
import { CoinPlansView } from '../ui/coin-plans-view'

const log = createLogger('admin-coin-plans')

export function CoinPlansScreen() {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const { state, reload } = useCoinPlans()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CoinPlanDraft>(emptyCoinPlanDraft())
  const [problems, setProblems] = useState<readonly CoinPlanProblem[]>([])
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState<AdminCoinPlan | null>(null)
  const [deletePending, setDeletePending] = useState(false)

  const openWith = (next: CoinPlanDraft) => {
    setDraft(next)
    setProblems([])
    setOpen(true)
  }
  const save = () => {
    const checked = checkCoinPlanDraft(draft)
    if (!checked.ok) return setProblems(checked.problems)
    const client = getSupabaseClient()
    if (client === null) return
    setProblems([])
    setPending(true)
    saveCoinPlan(client, checked.input)
      .then(() => {
        toast.add({ title: t('admin.premium.saved'), type: 'success' })
        setOpen(false)
        reload()
      })
      .catch((error: unknown) => {
        log.warn('saving a Premium plan failed', error)
        const code = errorCode(error)
        toast.add({ title: t(code === '23505' ? 'admin.premium.failed.duplicate' : code === '22023' ? 'admin.premium.failed.invalid' : 'admin.premium.saveFailed'), type: 'error', priority: 'high' })
      })
      .finally(() => setPending(false))
  }

  const remove = () => {
    const client = getSupabaseClient()
    if (client === null || deleting === null) return
    setDeletePending(true)
    deleteCoinPlan(client, deleting.id)
      .then(() => toast.add({ title: t('admin.premium.deleted'), type: 'success' }))
      .catch((error: unknown) => {
        log.warn('deleting a Premium plan failed', error)
        toast.add({ title: t(errorCode(error) === '23503' ? 'admin.premium.failed.hasPurchases' : 'admin.premium.deleteFailed'), type: 'error', priority: 'high' })
      })
      .finally(() => {
        setDeletePending(false)
        setDeleting(null)
        reload()
      })
  }

  return (
    <CoinPlansView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      plans={state.status === 'ready' ? state.value : []}
      onRetry={reload}
      onAdd={() => openWith(emptyCoinPlanDraft())}
      onEdit={(plan) => openWith(draftFromPlan(plan))}
      onDelete={setDeleting}
      dialog={
        <>
          <CoinPlanDialog open={open} onOpenChange={(next) => !pending && setOpen(next)} draft={draft} onDraftChange={setDraft} problems={problems} pending={pending} onSubmit={save} />
          <CoinPlanDeleteDialog open={deleting !== null} onOpenChange={(next) => !deletePending && !next && setDeleting(null)} name={deleting?.name ?? ''} pending={deletePending} onConfirm={remove} />
        </>
      }
    />
  )
}
