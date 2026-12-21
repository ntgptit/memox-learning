import { nameBasedId } from '@/shared/lib/ids'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { preferenceValues, type PreferenceKey, type PreferenceValues } from '../domain/preferences'
import { insertPreference, selectPreferenceValue, selectPreferences, updatePreferenceValue } from './statements'

export const PREFERENCE_TABLES = ['user_preferences'] as const

export async function readPreferences(database: SqlDatabase): Promise<PreferenceValues> {
  const rows = await database.getAll<{ key: string; value: string }>(selectPreferences.sql)
  return preferenceValues(new Map(rows.map((row) => [row.key, row.value])))
}

export async function savePreference<K extends PreferenceKey>(
  database: SqlDatabase,
  ownerId: string,
  key: K,
  value: PreferenceValues[K],
  now: Date = new Date(),
): Promise<void> {
  const id = await nameBasedId(`user_preferences:${ownerId}:${key}`)
  const json = JSON.stringify(value)
  const timestamp = now.toISOString()
  await database.writeTransaction(async (transaction) => {
    const existing = await transaction.getOptional<{ value: string }>(selectPreferenceValue.sql, [id])
    if (existing === null) {
      await transaction.execute(
        insertPreference.sql,
        [id, ownerId, key, json, timestamp, timestamp, timestamp],
      )
    } else if (existing.value !== json) {
      await transaction.execute(updatePreferenceValue.sql, [json, timestamp, timestamp, id])
    }
  })
}
