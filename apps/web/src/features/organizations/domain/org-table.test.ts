import { describe, expect, it } from 'vitest'

import { parseTableState, tableStateToSearch } from '@/shared/lib/table-state'

import { ORGS_TABLE } from './org-table'

describe('ORGS_TABLE', () => {
  it('opens by name, A to Z, with no filter', () => {
    expect(parseTableState({}, ORGS_TABLE)).toEqual({ search: '', filters: {}, sort: { key: 'name', dir: 'asc' }, page: 1, size: 20 })
  })

  it('reads the state filter, the sort and the page from the address, and writes them back', () => {
    const state = parseTableState({ state: 'no_owner', sort: 'members.desc', page: '2', q: 'cầu giấy' }, ORGS_TABLE)
    expect(state).toMatchObject({ search: 'cầu giấy', filters: { state: 'no_owner' }, sort: { key: 'members', dir: 'desc' }, page: 2 })
    expect(tableStateToSearch(state, ORGS_TABLE)).toEqual({ q: 'cầu giấy', state: 'no_owner', sort: 'members.desc', page: 2 })
  })

  it('drops a state or a sort the server does not know', () => {
    expect(parseTableState({ state: 'banned', sort: 'owners.asc' }, ORGS_TABLE)).toMatchObject({ filters: {}, sort: ORGS_TABLE.defaultSort })
  })
})
