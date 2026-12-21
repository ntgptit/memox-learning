import { useAdminAccess } from '@/features/admin'
import { useAuth } from '@/features/auth'
import { useTeachingAccess } from '@/features/classes'
import { useInbox } from '@/features/notifications'
import { useMyAvatar, useMyProfile } from '@/features/settings'
import { readStudyStreak, STUDY_STREAK_TABLES } from '@/features/stats'
import { useDueTotal } from '@/features/study'
import { LANGUAGE_NAME } from '@/l10n/locales'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { initialLetter } from '@/shared/lib/initial-letter'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { useAppSync } from '../providers/sync-context'

import { MeView } from './me-view'
import { SignOutRow } from './sign-out-row'
import { syncStatusOf } from './sync-status-of'
import { useSupportDot } from './use-support-dot'

const readStreak = (database: Parameters<typeof readStudyStreak>[0]) => readStudyStreak(database, new Date())

export function MenuPage() {
  const t = useT()
  const { state } = useAuth()
  const email = state.status === 'signedIn' ? (state.session.user.email ?? null) : null
  const signedIn = email !== null
  const { profile } = useMyProfile(signedIn)
  const avatar = useMyAvatar(signedIn)
  const database = useLocalDatabase()
  const streak = useLiveRead(database, readStreak, STUDY_STREAK_TABLES)
  const dueCount = useDueTotal(database)
  const { state: syncState } = useAppSync()
  const online = useOnlineStatus()
  const syncStatus = syncStatusOf(syncState, null, online)
  const inbox = useInbox()
  const access = useTeachingAccess()
  const isAdmin = useAdminAccess() === 'granted'
  const locale = useAppearanceStore((store) => store.locale)
  const supportUnread = useSupportDot()

  const displayName = profile !== null && profile !== 'unavailable' && profile.displayName !== null && profile.displayName.trim() !== '' ? profile.displayName : null
  const name = displayName ?? email?.split('@')[0] ?? ''
  const current = streak.status === 'ready' ? streak.data.current : 0
  const badge = inbox.badge
  const notificationsLine = badge.value === 0 ? t('nav.me.noneNew') : badge.overflow ? t('nav.me.unseenOverflow', { count: badge.value }) : t('nav.me.unseen', { count: badge.value })

  return (
    <MeView
      name={name}
      email={email}
      initial={initialLetter(name)}
      pictureUrl={avatar.url}
      streakLine={current > 0 ? t('nav.me.streakDays', { count: current }) : t('nav.me.streakNone')}
      streakTrayLine={t('stats.days', { count: current })}
      notificationsLine={notificationsLine}
      languageLine={LANGUAGE_NAME[locale]}
      dueCount={dueCount}
      syncStatus={syncStatus}
      canTeach={access.status === 'ready' && access.canTeach}
      isAdmin={isAdmin}
      supportUnread={supportUnread}
      signOut={<SignOutRow part="settings-group-4" boxed />}
    />
  )
}
