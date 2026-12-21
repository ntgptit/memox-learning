import { useAuth } from '@/features/auth'
import { PREFERENCE_TABLES, readPreferences, useSavePreference } from '@/features/preferences'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

export function useSettingsData() {
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const email = state.status === 'signedIn' ? (state.session.user.email ?? null) : null
  const database = useLocalDatabase()
  const preferences = useLiveRead(database, readPreferences, PREFERENCE_TABLES)
  const save = useSavePreference(database, ownerId)
  return { database, ownerId, email, values: preferences.status === 'ready' ? preferences.data : null, save }
}

export type SettingsData = ReturnType<typeof useSettingsData>
