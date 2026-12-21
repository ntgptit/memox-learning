export const SETTINGS_CLUSTERS = [
  { id: 'study', groups: ['learning', 'review', 'reminders', 'notifications', 'practice', 'input', 'audio'] },
  { id: 'content', groups: ['cards', 'appearance'] },
  { id: 'account', groups: ['account'] },
] as const
export type SettingsGroup = (typeof SETTINGS_CLUSTERS)[number]['groups'][number]

export const SETTINGS_HOME_CLUSTERS: readonly { id: 'study' | 'app'; groups: readonly SettingsGroup[] }[] = [
  { id: 'study', groups: ['learning', 'review', 'practice', 'reminders', 'input', 'audio', 'cards'] },
  { id: 'app', groups: ['appearance', 'notifications', 'account'] },
]

const SETTINGS_GROUPS: readonly string[] = SETTINGS_CLUSTERS.flatMap((cluster) => cluster.groups)

const LEGACY_GROUPS: Readonly<Record<string, SettingsGroup>> = { general: 'appearance', games: 'practice' }

export function isSettingsGroup(value: string): value is SettingsGroup {
  return SETTINGS_GROUPS.includes(value)
}

export function resolveSettingsGroup(value: string): SettingsGroup | null {
  if (isSettingsGroup(value)) return value
  return LEGACY_GROUPS[value] ?? null
}

export const NATIVE_ONLY_GROUPS: readonly SettingsGroup[] = ['reminders']

export function availableSettingsGroups(groups: readonly SettingsGroup[], nativeApp: boolean): SettingsGroup[] {
  return groups.filter((group) => nativeApp || !NATIVE_ONLY_GROUPS.includes(group))
}
