import type { MessageId } from '@/l10n/messages'

import type { LogIssueStatus } from './log-issue-table'

export const ISSUE_STATUS_WORD: Readonly<Record<LogIssueStatus, MessageId>> = {
  open: 'admin.logIssues.status.open',
  acknowledged: 'admin.logIssues.status.acknowledged',
  resolved: 'admin.logIssues.status.resolved',
  ignored: 'admin.logIssues.status.ignored',
}

export const ISSUE_ENV_WORD: Readonly<Record<string, MessageId>> = {
  production: 'admin.logIssues.env.production',
  preview: 'admin.logIssues.env.preview',
  local: 'admin.logIssues.env.local',
}
