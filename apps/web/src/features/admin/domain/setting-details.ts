import { draftOf, parseDraft, type SettingType, type SettingValue } from './setting-draft'

export const SETTING_DESCRIPTION_MAX = 300

export interface SettingDetailsDraft {
  description: string
  defaultDraft: string
}

export interface SettingDetailsInput {
  description: string
  defaultValue: SettingValue
}

export type SettingDetailsProblem = 'description' | 'defaultValue'

export type SettingDetailsCheck = { ok: true; input: SettingDetailsInput } | { ok: false; problems: readonly SettingDetailsProblem[] }

export function settingDetailsDraftOf(setting: { description: string; defaultValue: SettingValue }): SettingDetailsDraft {
  return { description: setting.description, defaultDraft: draftOf(setting.defaultValue) }
}

function parseDefault(type: SettingType, draft: string): SettingValue | null {
  if (type === 'boolean') return draft === 'true' ? true : draft === 'false' ? false : null
  return parseDraft(type, draft)
}

export function checkSettingDetails(type: SettingType, draft: SettingDetailsDraft): SettingDetailsCheck {
  const problems: SettingDetailsProblem[] = []
  const description = draft.description.trim()
  const defaultValue = parseDefault(type, draft.defaultDraft)
  if (description.length > SETTING_DESCRIPTION_MAX) problems.push('description')
  if (defaultValue === null) problems.push('defaultValue')
  if (problems.length > 0 || defaultValue === null) return { ok: false, problems }
  return { ok: true, input: { description, defaultValue } }
}
