import { useReminderSettings } from '@/features/preferences'
import { addReminderWindow, changeReminderWindow, REMINDER_MAX_WINDOWS, reminderTimeOptions, removeReminderWindow } from '@/features/srs'

import { RemindersView } from '../ui/reminders-view'
import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

export function RemindersScreen({ data }: { data: SettingsData }) {
  const settings = useReminderSettings({ database: data.database, ownerId: data.ownerId })
  if (settings === null) return <SettingsLoading />
  const list = [...settings.windows]
  return (
    <RemindersView
      enabled={settings.enabled}
      denied={settings.denied}
      windows={settings.windows}
      maxWindows={REMINDER_MAX_WINDOWS}
      timeOptions={reminderTimeOptions}
      onToggle={settings.toggle}
      onChange={(index, edge, time) => settings.saveWindows(changeReminderWindow(list, index, edge, time))}
      onRemove={(index) => settings.saveWindows(removeReminderWindow(list, index))}
      onAdd={() => settings.saveWindows(addReminderWindow(list))}
      onOpenSettings={settings.open}
    />
  )
}
