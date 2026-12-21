import { describe, expect, it } from 'vitest'

import { parseTableState, withTableChange, type TableState } from '@/shared/lib/table-state'

import { LOG_ACCOUNTS_TABLE, LOG_ENTRIES_TABLE, logHourOf, logScopeOf } from './log-table'

describe('the device log tables', () => {
  it('has the default scope (warnings and errors, 24 hours) when the address says nothing', () => {
    expect(logScopeOf(parseTableState({}, LOG_ACCOUNTS_TABLE))).toEqual({ level: 'problems', period: '24h' })
  })

  it('reads a level and a period from the address, and drops the default and unknown ones', () => {
    expect(logScopeOf(parseTableState({ level: 'error', period: '7d' }, LOG_ACCOUNTS_TABLE))).toEqual({ level: 'error', period: '7d' })
    expect(logScopeOf(parseTableState({ level: 'every' }, LOG_ACCOUNTS_TABLE)).level).toBe('all')
    expect(parseTableState({ level: 'problems', period: '24h' }, LOG_ACCOUNTS_TABLE).filters).toEqual({})
    expect(parseTableState({ level: 'fatal', period: '1y' }, LOG_ACCOUNTS_TABLE).filters).toEqual({})
  })

  it('keeps the account, the device and the version of one account\'s logs', () => {
    expect(parseTableState({ owner: 'o1', device: 'Android|app', version: 'abc1234' }, LOG_ENTRIES_TABLE).filters).toEqual({ owner: 'o1', device: 'Android|app', version: 'abc1234' })
    expect(parseTableState({ sort: 'received.asc' }, LOG_ENTRIES_TABLE).sort).toEqual({ key: 'received', dir: 'asc' })
  })
})

describe('the hour picked on the histogram', () => {
  it('keeps a whole UTC hour from the address and gives its window, end excluded', () => {
    const state = parseTableState({ owner: 'o1', hour: '2026-12-16T08:00:00.000Z' }, LOG_ENTRIES_TABLE)
    expect(state.filters.hour).toBe('2026-12-16T08:00:00.000Z')
    expect(logHourOf(state)).toEqual({ from: '2026-12-16T08:00:00.000Z', to: '2026-12-16T09:00:00.000Z' })
  })

  it('drops an hour that is not the start of a UTC hour, or not a time at all', () => {
    for (const hour of ['2026-12-16T08:30:00.000Z', '2026-12-16T08:00:00Z', 'yesterday', '']) {
      const state = parseTableState({ owner: 'o1', hour }, LOG_ENTRIES_TABLE)
      expect(state.filters.hour).toBeUndefined()
      expect(logHourOf(state)).toBeNull()
    }
  })

  it('has no hour on the accounts table, and picking one sends the entries back to page 1', () => {
    expect(parseTableState({ hour: '2026-12-16T08:00:00.000Z' }, LOG_ACCOUNTS_TABLE).filters).toEqual({})
    const onPage3: TableState = { ...parseTableState({ owner: 'o1', page: 3 }, LOG_ENTRIES_TABLE) }
    expect(onPage3.page).toBe(3)
    const picked = withTableChange(onPage3, { filters: { ...onPage3.filters, hour: '2026-12-16T08:00:00.000Z' } })
    expect(picked.page).toBe(1)
    expect(logHourOf(picked)).not.toBeNull()
  })
})
