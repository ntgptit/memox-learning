import type { SupabaseClient } from '@supabase/supabase-js'

export type SupportLogLevel = 'error' | 'warn'

export interface SupportUserLog {
  id: string
  receivedAt: string
  level: SupportLogLevel
  logger: string
  message: string
  appVersion: string | null
  device: string
}

interface SupportUserLogRecord {
  id: string
  received_at: string
  level: string
  logger: string
  message: string
  app_version: string | null
  device: string | null
}

export const SUPPORT_LOG_WINDOW_MS = 86_400_000
export const SUPPORT_LOG_LIMIT = 5

export class SupportContextDenied extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SupportContextDenied'
  }
}

export function throwContextError(error: { code?: string; message: string }): never {
  if (error.code === '42501') throw new SupportContextDenied(error.message)
  throw new Error(error.message)
}

function toLog(record: SupportUserLogRecord): SupportUserLog | null {
  if (record.level !== 'error' && record.level !== 'warn') return null
  return {
    id: record.id,
    receivedAt: record.received_at,
    level: record.level,
    logger: record.logger,
    message: record.message,
    appVersion: record.app_version,
    device: record.device ?? '',
  }
}

export async function readSupportUserLogs(client: SupabaseClient, userId: string, now: Date, limit = SUPPORT_LOG_LIMIT): Promise<SupportUserLog[]> {
  const { data, error } = await client.rpc('fc_admin_list_client_logs', {
    p_owner: userId,
    p_from: new Date(now.getTime() - SUPPORT_LOG_WINDOW_MS).toISOString(),
    p_levels: ['error', 'warn'],
    p_limit: limit,
    p_offset: 0,
    p_sort: 'received_desc',
  })
  if (error) throwContextError(error)
  return ((data ?? []) as SupportUserLogRecord[]).flatMap((record) => toLog(record) ?? [])
}
