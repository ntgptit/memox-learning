import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { setSetting, setSettingDetails, type AppSetting } from '../data/settings-admin'
import type { SettingDetailsInput } from '../domain/setting-details'
import type { SettingValue } from '../domain/setting-draft'
import { useSettings } from '../hooks/use-settings'
import { SettingDetailsDialog } from '../ui/setting-details-dialog'
import { SettingsView } from '../ui/settings-view'

const log = createLogger('admin-settings')

export function SettingsScreen() {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const { state, reload } = useSettings()
  const [editing, setEditing] = useState<AppSetting | null>(null)
  const [pending, setPending] = useState(false)

  const save = async (key: string, value: SettingValue): Promise<boolean> => {
    const client = getSupabaseClient()
    if (client === null) return false
    try {
      await setSetting(client, key, value)
      toast.add({ title: t('admin.settings.saved'), type: 'success' })
      reload()
      return true
    } catch (error: unknown) {
      log.warn('saving a setting failed', error)
      toast.add({ title: t('admin.settings.saveFailed'), type: 'error', priority: 'high' })
      return false
    }
  }

  const saveDetails = async (setting: AppSetting, input: SettingDetailsInput) => {
    const client = getSupabaseClient()
    if (client === null) return
    setPending(true)
    try {
      await setSettingDetails(client, setting.key, input)
      toast.add({ title: t('admin.settings.details.saved'), type: 'success' })
      setEditing(null)
      reload()
    } catch (error: unknown) {
      log.warn('saving the details of a setting failed', error)
      toast.add({ title: t('admin.settings.saveFailed'), type: 'error', priority: 'high' })
    } finally {
      setPending(false)
    }
  }

  return (
    <SettingsView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      settings={state.status === 'ready' ? state.settings : []}
      onRetry={reload}
      onSave={save}
      onEditDetails={setEditing}
      dialog={editing === null ? null : <SettingDetailsDialog key={editing.key} setting={editing} pending={pending} onClose={() => setEditing(null)} onSubmit={(input) => void saveDetails(editing, input)} />}
    />
  )
}
