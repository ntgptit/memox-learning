import { describe, expect, it } from 'vitest'

import { parseTableState } from '@/shared/lib/table-state'

import { LOG_ISSUES_TABLE, logIssueFilterOf } from './log-issue-table'

const now = new Date('2026-12-18T10:00:00.000Z')

describe('logIssueFilterOf', () => {
  it('reads the last seven days of warnings and errors from people, every build', () => {
    expect(logIssueFilterOf({ filters: {} }, now)).toEqual({ from: '2026-12-11T10:00:00.000Z', envs: null, automated: false, levels: ['warn', 'error'] })
  })

  it('narrows to a build, an automated source or every source, and another period', () => {
    expect(logIssueFilterOf({ filters: { env: 'preview', source: 'automated', period: '24h' } }, now)).toEqual({
      from: '2026-12-17T10:00:00.000Z',
      envs: ['preview'],
      automated: true,
      levels: ['warn', 'error'],
    })
    expect(logIssueFilterOf({ filters: { source: 'all' } }, now).automated).toBeNull()
  })
})

describe('LOG_ISSUES_TABLE', () => {
  it('drops values it does not know from the address', () => {
    expect(parseTableState({ env: 'staging', source: 'people', period: '7d' }, LOG_ISSUES_TABLE).filters).toEqual({})
    expect(parseTableState({ env: 'local', source: 'all', period: '30d' }, LOG_ISSUES_TABLE).filters).toEqual({ env: 'local', source: 'all', period: '30d' })
  })
})
