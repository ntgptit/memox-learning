import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback } from 'react'

import { readClientLogAccount, readClientLogsHistogram, type ClientLogAccount, type ClientLogHistogramFilter } from '../data/client-log-reader'
import type { ClientLogScope } from '../domain/client-log-filter'
import { logsHistogramFromCounts, type LogsHistogram } from '../domain/logs-histogram'

import { useServerRead, type ServerRead } from '@/infrastructure/supabase/use-server-read'

export function useClientLogAccount(ownerId: string, scope: ClientLogScope): { state: ServerRead<ClientLogAccount | null>; reload: () => void } {
  const read = useCallback((client: SupabaseClient) => readClientLogAccount(client, ownerId, scope, new Date()), [ownerId, scope])
  return useServerRead(read, 'the account of the logs')
}

export async function readClientLogsHistogramModel(client: SupabaseClient, filter: ClientLogHistogramFilter, now: Date): Promise<LogsHistogram> {
  return logsHistogramFromCounts(await readClientLogsHistogram(client, filter, now), now)
}

export function useClientLogsHistogram(filter: ClientLogHistogramFilter, enabled = true): { state: ServerRead<LogsHistogram>; reload: () => void } {
  const { ownerId, device, appVersion } = filter
  const read = useCallback(
    (client: SupabaseClient) => readClientLogsHistogramModel(client, { ownerId, device, appVersion }, new Date()),
    [appVersion, device, ownerId],
  )
  return useServerRead(read, 'the hourly histogram of the logs', enabled && ownerId !== '')
}
