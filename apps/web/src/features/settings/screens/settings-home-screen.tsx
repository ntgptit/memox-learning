import { useAuth } from '@/features/auth'
import { usePreferenceValues, useReminderStatus, type PreferenceValues } from '@/features/preferences'
import { msToDays, SRS_LEARNING_POSITIONS, SrsSettingsRepository, type SrsSettings } from '@/features/srs'
import { useStudySettings, type StudySettings } from '@/features/study'
import { isNativeApp } from '@/infrastructure/capacitor/platform'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import type { TextSize } from '@/shared/lib/text-size'
import { useAppearanceStore, type ThemePreference } from '@/shared/stores/appearance-store'

import { availableSettingsGroups, SETTINGS_HOME_CLUSTERS, type SettingsGroup } from '../domain/settings-groups'
import { SettingsHomeView, type SettingsHomeCluster } from '../ui/settings-home-view'

const SRS_TABLES = ['srs_boxes'] as const
const FIRST_BOX = SRS_LEARNING_POSITIONS[0] ?? 1
const LAST_BOX = SRS_LEARNING_POSITIONS[SRS_LEARNING_POSITIONS.length - 1] ?? 7

function reminderStatusLine(t: ReturnType<typeof useT>, { read, permission }: ReturnType<typeof useReminderStatus>): string {
  if (read.status !== 'ready') return t('settings.group.reminders.hint')
  if (permission === 'denied') return t('settings.reminders.status.denied')
  if (!read.data['reminder.enabled']) return t('settings.reminders.status.off')
  const windows = read.data['reminder.windows']
  const [first] = windows
  if (windows.length === 1 && first !== undefined) return t('settings.reminders.status.one', { from: first.start, to: first.end })
  return t('settings.reminders.status.many', { count: windows.length })
}

interface SummarySources {
  t: ReturnType<typeof useT>
  email: string | null
  reminders: ReturnType<typeof useReminderStatus>
  values: PreferenceValues | null
  study: StudySettings | null
  srs: SrsSettings | null
  theme: ThemePreference
  textSize: TextSize
}

function groupSummary(group: SettingsGroup, available: boolean, sources: SummarySources): string {
  const { t, email, reminders, values, study, srs, theme, textSize } = sources
  if (!available) return t('settings.group.reminders.nativeOnly')
  if (group === 'account') return email ?? t('settings.group.account.hint')
  if (group === 'reminders') return reminderStatusLine(t, reminders)
  if (group === 'appearance') return `${t(`settings.appearance.theme.${theme}`)} · ${t(`settings.appearance.textSize.${textSize}`)}`
  if (group === 'learning' && study !== null) {
    const cards = t('settings.study.cards', { count: study.windowSize })
    return study.shuffleCards ? `${cards} · ${t('settings.study.shuffle')}` : cards
  }
  if (group === 'review') {
    if (srs !== null) {
      return t('settings.srs.intervalsSummary', {
        count: SRS_LEARNING_POSITIONS.length,
        min: msToDays(srs.intervals[FIRST_BOX]),
        max: msToDays(srs.intervals[LAST_BOX]),
      })
    }
    if (values !== null) return t(`settings.srs.repeatOrder.${values['srs.repeat_order']}`)
  }
  if (group === 'practice' && values !== null) {
    return `${t(`settings.srs.singleGame.${values['game.single.selection_mode']}`)} · ${t('settings.autoplay.seconds', { seconds: values['game.recall.timer_seconds'] })}`
  }
  if (group === 'input' && values !== null) return t(`settings.input.mode.${values['input.keyboard.mode']}`)
  if (group === 'audio' && values !== null) {
    const rate = t('settings.speech.rateValue', { rate: values['speech.rate'] })
    return values['speech.auto_read'] ? `${rate} · ${t('settings.speech.autoRead')}` : `${t('settings.speech.rate')}: ${rate}`
  }
  if (group === 'cards' && values !== null && values['card.duplicates.check']) return t('settings.cards.duplicates')
  return t(`settings.group.${group}.hint`)
}

export function SettingsHomeScreen({ nativeApp = isNativeApp }: { nativeApp?: boolean }) {
  const t = useT()
  const { state } = useAuth()
  const database = useLocalDatabase()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const email = state.status === 'signedIn' ? (state.session.user.email ?? null) : null
  const reminders = useReminderStatus(database)
  const preferences = usePreferenceValues(database)
  const studyRead = useStudySettings(database, ownerId)
  const srsRead = useLiveRead(database, (db) => new SrsSettingsRepository(db).load(), SRS_TABLES)
  const theme = useAppearanceStore((appearance) => appearance.theme)
  const textSize = useAppearanceStore((appearance) => appearance.textSize)

  const sources: SummarySources = {
    t,
    email,
    reminders,
    values: preferences.status === 'ready' ? preferences.data : null,
    study: studyRead?.settings ?? null,
    srs: srsRead.status === 'ready' ? srsRead.data : null,
    theme,
    textSize,
  }

  const clusters: SettingsHomeCluster[] = SETTINGS_HOME_CLUSTERS.map((cluster) => ({
    id: cluster.id,
    rows: cluster.groups.map((group) => {
      const available = availableSettingsGroups([group], nativeApp).length > 0
      return { group, available, description: groupSummary(group, available, sources) }
    }),
  }))

  return <SettingsHomeView clusters={clusters} />
}
