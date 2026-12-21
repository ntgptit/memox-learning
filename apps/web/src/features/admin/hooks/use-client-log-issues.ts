import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback } from 'react'

import { listClientLogIssues, type ClientLogIssue } from '../data/client-log-issues'
import { logIssueFilterOf } from '../domain/log-issue-table'

import { useServerRead, type ServerRead } from '@/infrastructure/supabase/use-server-read'

export interface LogIssueFilters {
  period: string | undefined
  env: string | undefined
  source: string | undefined
}

export function useClientLogIssues({ period, env, source }: LogIssueFilters): { state: ServerRead<ClientLogIssue[]>; reload: () => void } {
  const read = useCallback(
    (client: SupabaseClient) => {
      const filters = { ...(period === undefined ? {} : { period }), ...(env === undefined ? {} : { env }), ...(source === undefined ? {} : { source }) }
      return listClientLogIssues(client, logIssueFilterOf({ filters }, new Date()))
    },
    [env, period, source],
  )
  return useServerRead(read, 'the issues of the device logs')
}
