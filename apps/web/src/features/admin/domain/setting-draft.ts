export type SettingType = 'boolean' | 'number' | 'string'

export type SettingValue = boolean | number | string

export function draftOf(value: SettingValue): string {
  return String(value)
}

export function parseDraft(type: Exclude<SettingType, 'boolean'>, draft: string): SettingValue | null {
  if (type === 'string') return draft
  const trimmed = draft.trim()
  if (trimmed === '') return null
  const number = Number(trimmed)
  return Number.isFinite(number) ? number : null
}
