import { isCategoryEnabled, NotificationSettingsView, settingCategories, withCategory } from '@/features/notifications'

import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

export function NotificationsScreen({ data, isStaff }: { data: SettingsData; isStaff: boolean }) {
  const setting = data.values?.['notifications.categories'] ?? null
  if (setting === null) return <SettingsLoading />
  return (
    <NotificationSettingsView
      categories={settingCategories(isStaff).map((category) => ({ category, enabled: isCategoryEnabled(setting, category) }))}
      onToggle={(category, enabled) => data.save('notifications.categories', withCategory(setting, category, enabled))}
    />
  )
}
