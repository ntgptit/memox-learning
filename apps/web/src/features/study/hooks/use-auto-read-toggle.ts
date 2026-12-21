import { savePreference } from '@/features/preferences'
import { useAutoReadStore } from '@/shared/hooks/use-auto-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('auto-read-toggle')

export function useAutoReadToggle(database: SqlDatabase | null, ownerId: string): { enabled: boolean; toggle: () => void } {
  const t = useT()
  const toast = useToast()
  const enabled = useAutoReadStore((state) => state.enabled)
  const toggle = () => {
    if (database === null) return
    const next = !enabled
    useAutoReadStore.setState({ enabled: next })
    savePreference(database, ownerId, 'speech.auto_read', next).catch((error: unknown) => {
      log.error('saving speech.auto_read failed', error)
      useAutoReadStore.setState({ enabled: !next })
      toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
    })
  }
  return { enabled, toggle }
}
