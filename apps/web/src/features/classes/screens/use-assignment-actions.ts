import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { decidePendingAttempt, revokeClassAssignment, setAssignmentGradingPolicy, setAssignmentTargets, type GradingPolicy } from '../data/assignment-rpc'

export function useAssignmentActions(assignmentId: string, reload: () => void) {
  const t = useT()
  const toast = useToast()
  const [deciding, setDeciding] = useState<'count' | 'personal' | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [savingTargets, setSavingTargets] = useState(false)
  const [targetsError, setTargetsError] = useState<string | null>(null)
  const client = getSupabaseClient

  const decide = async (attemptId: string, decision: 'count' | 'personal') => {
    const supabase = client()
    if (supabase === null || deciding !== null) return false
    setDeciding(decision)
    try {
      const { outcome } = await decidePendingAttempt(supabase, attemptId, decision)
      toast.add({ title: t(outcome === 'counted' ? 'class.decide.counted' : decision === 'count' ? 'class.decide.noSlot' : 'class.decide.kept'), type: outcome === 'counted' || decision === 'personal' ? 'success' : 'info' })
      reload()
      return true
    } catch {
      toast.add({ title: t('class.save.failed'), type: 'error', priority: 'high' })
      return false
    } finally {
      setDeciding(null)
    }
  }

  const policy = (next: GradingPolicy) => {
    const supabase = client()
    if (supabase === null) return
    setAssignmentGradingPolicy(supabase, assignmentId, next).then(
      () => {
        toast.add({ title: t('class.results.policyChanged'), type: 'success' })
        reload()
      },
      () => toast.add({ title: t('class.save.failed'), type: 'error', priority: 'high' }),
    )
  }

  const revoke = async () => {
    const supabase = client()
    if (supabase === null || revoking) return false
    setRevoking(true)
    try {
      await revokeClassAssignment(supabase, assignmentId)
      toast.add({ title: t('class.results.revoked'), type: 'success' })
      reload()
      return true
    } catch {
      toast.add({ title: t('class.save.failed'), type: 'error', priority: 'high' })
      return false
    } finally {
      setRevoking(false)
    }
  }

  const saveTargets = async (userIds: readonly string[]) => {
    const supabase = client()
    if (supabase === null || savingTargets) return false
    setSavingTargets(true)
    setTargetsError(null)
    try {
      await setAssignmentTargets(supabase, assignmentId, userIds)
      toast.add({ title: t('class.targets.saved'), type: 'success' })
      reload()
      return true
    } catch {
      setTargetsError(t('class.targets.refused'))
      return false
    } finally {
      setSavingTargets(false)
    }
  }

  return { deciding, decide, policy, revoking, revoke, savingTargets, targetsError, clearTargetsError: () => setTargetsError(null), saveTargets }
}
