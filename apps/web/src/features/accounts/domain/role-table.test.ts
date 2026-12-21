import { describe, expect, it } from 'vitest'

import { parseTableState, tableStateToSearch } from '@/shared/lib/table-state'

import { DEFAULT_ROLE, ROLES_TABLE, selectedRole } from './role-table'

describe('ROLES_TABLE', () => {
  it('opens on the admin role, newest grant first', () => {
    const state = parseTableState({}, ROLES_TABLE)
    expect(selectedRole(state)).toBe(DEFAULT_ROLE)
    expect(state.sort).toEqual({ key: 'granted', dir: 'desc' })
  })

  it('keeps the chosen role, the search and the sort in the address', () => {
    const state = parseTableState({ role: 'editor', q: 'lan', sort: 'email.asc', page: 2 }, ROLES_TABLE)
    expect(selectedRole(state)).toBe('editor')
    expect(tableStateToSearch(state, ROLES_TABLE)).toEqual({ q: 'lan', role: 'editor', sort: 'email.asc', page: 2 })
  })

  it('drops a sort the server does not know', () => {
    expect(parseTableState({ sort: 'role.asc' }, ROLES_TABLE).sort).toEqual(ROLES_TABLE.defaultSort)
  })
})
