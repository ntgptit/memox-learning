import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useTableUrlState } from '@/shared/hooks/use-table-url-state'
import { withTableChange } from '@/shared/lib/table-state'

import { setClientLogIssueStatus, type ClientLogIssueStatusInput } from '../data/client-log-issues'
import { LOG_ISSUES_TABLE } from '../domain/log-issue-table'
import { useClientLogIssues } from '../hooks/use-client-log-issues'
import { LogIssuesView } from '../ui/log-issues-view'

export function LogIssuesScreen() {
  const online = useOnlineStatus()
  const { state: query, setState } = useTableUrlState(LOG_ISSUES_TABLE)
  const { period, env, source } = query.filters
  const { state, reload } = useClientLogIssues({ period, env, source })
  const [viewingFingerprint, setViewingFingerprint] = useState<string | null>(null)
  const issues = state.status === 'ready' ? state.value : []
  const viewing = issues.find((issue) => issue.fingerprint === viewingFingerprint) ?? null
  const save = async (input: ClientLogIssueStatusInput) => {
    const client = getSupabaseClient()
    if (client === null) throw new Error('no client')
    await setClientLogIssueStatus(client, input)
    reload()
  }
  return (
    <LogIssuesView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      issues={issues}
      query={query}
      onQueryChange={(change) => setState(withTableChange(query, change))}
      onRetry={reload}
      viewing={viewing}
      onView={(issue) => setViewingFingerprint(issue?.fingerprint ?? null)}
      onSave={save}
    />
  )
}
