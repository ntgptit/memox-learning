import { useCallback, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { restoreExams, softDeleteExams } from '../data/exam-trash-admin'
import { errorCode } from '@/shared/errors/error-code'

const log = createLogger('admin-exams-trash')

export function useExamTrash(after: () => void) {
  const t = useT()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const run = useCallback(
    async (kind: 'delete' | 'restore', ids: readonly string[]): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        const changed = kind === 'delete' ? await softDeleteExams(client, ids) : await restoreExams(client, ids)
        const skipped = ids.length - changed
        const title = t(kind === 'delete' ? 'admin.exams.trash.deleted' : 'admin.exams.trash.restored', { count: changed })
        toast.add({ title: skipped > 0 ? `${title} ${t('admin.exams.trash.skipped', { count: skipped })}` : title, type: changed > 0 ? 'success' : 'info' })
        if (changed > 0) after()
        return true
      } catch (error) {
        log.warn('changing the exams failed', { kind, count: ids.length, error })
        toast.add({ title: t(errorCode(error) === '42501' ? 'admin.exams.trash.forbidden' : 'admin.exams.trash.failed'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [after, t, toast],
  )
  return { run, busy }
}
