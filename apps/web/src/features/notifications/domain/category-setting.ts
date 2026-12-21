import { NOTIFICATION_CATEGORIES, type NotificationCategory } from './inbox'

export type CategorySetting = Readonly<Record<string, boolean>>

type SwitchableCategory = Exclude<NotificationCategory, 'support'>

export function settingCategories(isStaff: boolean): SwitchableCategory[] {
  return NOTIFICATION_CATEGORIES.filter((category): category is SwitchableCategory => category !== 'support' && (isStaff || category !== 'admin'))
}

export function isCategoryEnabled(setting: CategorySetting, category: string): boolean {
  return setting[category] !== false
}

export function withCategory(setting: CategorySetting, category: string, enabled: boolean): CategorySetting {
  const { [category]: _removed, ...others } = setting
  return enabled ? others : { ...others, [category]: false }
}

export const MANDATORY_NOTIFICATION_KINDS: ReadonlySet<string> = new Set([
  'class.removed',
  'org.rights_changed',
  'org.removed',
  'org.copy_expiring',
  'org.status_changed',
  'org.teaching_suspended',
  'exam.share_revoked',
  'account.role_changed',
  'support.reply',
  'story.comment_hidden',
])

export function isNotificationDelivered(setting: CategorySetting, kind: string, category: string): boolean {
  return MANDATORY_NOTIFICATION_KINDS.has(kind) || isCategoryEnabled(setting, category)
}
