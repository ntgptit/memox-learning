import { useEffect } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

const NEW_ROUND_FAILED_TOAST_ID = 'review-new-round-failed'

export function useNewRoundFailedNotice(failed: boolean): void {
  const t = useT()
  const toast = useToast()
  useEffect(() => {
    if (!failed) return
    toast.add({ id: NEW_ROUND_FAILED_TOAST_ID, title: t('review.newRoundFailed'), type: 'error', priority: 'high' })
  }, [failed, t, toast])
}
