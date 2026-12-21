import type { SqlDatabase } from '@/shared/lib/sql-database'

import { StudySettingsRepository, type StudySettings } from './study-settings-repository'
import { countStudyGameSettings, selectStudySettingsId } from './statements'

export interface StudySettingsData {
  settings: StudySettings
  synced: boolean
}

export const STUDY_SETTINGS_TABLES = ['study_settings', 'study_game_settings', 'study_games'] as const

export async function readStudySettings(database: SqlDatabase, ownerId: string): Promise<StudySettingsData> {
  const [settings, row, games] = await Promise.all([
    new StudySettingsRepository(database).load(ownerId),
    database.getOptional<{ id: string }>(selectStudySettingsId.sql, [ownerId]),
    database.getOptional<{ count: number }>(countStudyGameSettings.sql),
  ])
  return { settings, synced: row !== null && Number(games?.count ?? 0) > 0 }
}
