import type { SupabaseClient } from '@supabase/supabase-js'

import type { SettingDetailsInput } from '../domain/setting-details'
import type { SettingType, SettingValue } from '../domain/setting-draft'

export interface AppSetting {
  key: string
  type: SettingType
  value: SettingValue
  defaultValue: SettingValue
  description: string
  isPublic: boolean
  updatedAt: string
}

interface SettingRecord {
  key: string
  value_type: SettingType
  value: SettingValue
  default_value: SettingValue
  description: string
  is_public: boolean
  updated_at: string
}

export async function listSettings(client: SupabaseClient): Promise<AppSetting[]> {
  const { data, error } = await client.rpc('fc_admin_list_settings')
  if (error) throw error
  return (data as SettingRecord[]).map((record) => ({
    key: record.key,
    type: record.value_type,
    value: record.value,
    defaultValue: record.default_value,
    description: record.description,
    isPublic: record.is_public,
    updatedAt: record.updated_at,
  }))
}

export async function setSetting(client: SupabaseClient, key: string, value: SettingValue): Promise<void> {
  const { error } = await client.rpc('fc_admin_set_setting', { p_key: key, p_value: value })
  if (error) throw error
}

export async function setSettingDetails(client: SupabaseClient, key: string, details: SettingDetailsInput): Promise<void> {
  const { error } = await client.rpc('fc_admin_set_setting_details', { p_key: key, p_description: details.description, p_default_value: details.defaultValue })
  if (error) throw error
}
