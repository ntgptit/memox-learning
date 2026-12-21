import { PowerSyncDatabase } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'

import { appPlatform, type AppPlatform } from '@/infrastructure/capacitor/platform'
import type { AppConfig } from '@/infrastructure/env'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { appSchema } from './schema'
import { SupabaseConnector } from './supabase-connector'

const DATABASE_FILENAME = 'studybloom.sqlite'

export type DatabaseDriver = 'wa-sqlite' | 'capacitor-sqlite'

export function databaseDriverFor(platform: AppPlatform): DatabaseDriver {
  return platform === 'web' ? 'wa-sqlite' : 'capacitor-sqlite'
}

function e2eKeepsWebDatabase(): boolean {
  return import.meta.env.VITE_E2E === '1' && (globalThis as { __E2E_WEB_DATABASE__?: boolean }).__E2E_WEB_DATABASE__ === true
}

export async function createPowerSyncDatabase(platform: AppPlatform = appPlatform): Promise<PowerSyncDatabase> {
  const options = { schema: appSchema, database: { dbFilename: DATABASE_FILENAME } }
  if (databaseDriverFor(platform) === 'wa-sqlite' || e2eKeepsWebDatabase()) {
    return new PowerSyncDatabase(options)
  }
  const { PowerSyncDatabase: NativePowerSyncDatabase } = await import('@powersync/capacitor')
  return new NativePowerSyncDatabase(options)
}

export async function connectPowerSync(
  database: PowerSyncDatabase,
  supabase: SupabaseClient,
  config: AppConfig,
): Promise<boolean> {
  if (config.powerSyncUrl === undefined) {
    return false
  }
  await database.connect(new SupabaseConnector(supabase, config.powerSyncUrl))
  return true
}

export function asSqlDatabase(database: PowerSyncDatabase): SqlDatabase {
  return database
}
