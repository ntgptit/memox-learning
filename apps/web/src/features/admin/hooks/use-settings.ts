import { useMemo } from 'react'

import { listSettings, type AppSetting } from '../data/settings-admin'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export type SettingsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; settings: readonly AppSetting[] }

export function useSettings(): { state: SettingsState; reload: () => void } {
  const { state: raw, reload } = useServerRead(listSettings, 'the settings')
  const state = useMemo<SettingsState>(() => (raw.status === 'ready' ? { status: 'ready', settings: raw.value } : raw), [raw])
  return { state, reload }
}
