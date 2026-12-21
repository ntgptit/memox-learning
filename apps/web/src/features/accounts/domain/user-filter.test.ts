import { describe, expect, it } from 'vitest'

import { parseTableState, tableStateToSearch } from '@/shared/lib/table-state'

import { canManageAccount, createdRangeBounds, isNamedRole, USERS_TABLE, whyNotManageable } from './user-filter'

const learner = { id: 'u1', isSuperAdmin: false, roles: [] as string[] }

describe('canManageAccount', () => {
  it('lets an admin manage a learner or an editor', () => {
    expect(canManageAccount(learner, 'me', false, true)).toBe(true)
    expect(canManageAccount({ ...learner, roles: ['editor'] }, 'me', false, true)).toBe(true)
  })

  it('never offers oneself or the super admin', () => {
    expect(canManageAccount({ ...learner, id: 'me' }, 'me', true, true)).toBe(false)
    expect(canManageAccount({ ...learner, isSuperAdmin: true, roles: ['admin'] }, 'me', true, true)).toBe(false)
  })

  it('offers an admin account only to the super admin', () => {
    const admin = { ...learner, roles: ['admin'] }
    expect(canManageAccount(admin, 'me', false, true)).toBe(false)
    expect(canManageAccount(admin, 'me', true, true)).toBe(true)
  })
})

describe('isNamedRole', () => {
  it('names the system roles, teacher included, and leaves an unknown code as is', () => {
    expect(['admin', 'editor', 'teacher', 'super_admin'].every(isNamedRole)).toBe(true)
    expect(isNamedRole('guest')).toBe(false)
  })
})

describe('whyNotManageable', () => {
  it('names the rule that stops the action, so a row can say why its icon is off', () => {
    expect(whyNotManageable({ ...learner, id: 'me' }, 'me', true, true)).toBe('self')
    expect(whyNotManageable({ ...learner, isSuperAdmin: true, roles: ['admin'] }, 'me', true, true)).toBe('superAdmin')
    expect(whyNotManageable({ ...learner, roles: ['admin'] }, 'me', false, true)).toBe('adminHolder')
    expect(whyNotManageable(learner, 'me', false, true)).toBeNull()
  })

  it('stops every action on an account holding an admin permission the viewer lacks, after the older rules (stronger)', () => {
    expect(whyNotManageable({ ...learner, roles: ['custom_9f8e7d6c'] }, 'me', true, false)).toBe('stronger')
    expect(whyNotManageable({ ...learner, roles: ['admin'] }, 'me', false, false)).toBe('adminHolder')
    expect(whyNotManageable({ ...learner, id: 'me' }, 'me', true, false)).toBe('self')
    expect(canManageAccount({ ...learner, roles: ['custom_9f8e7d6c'] }, 'me', true, false)).toBe(false)
  })
})

describe('createdRangeBounds', () => {
  it('starts the range at its first day and ends it at the start of the day after the last (the server\'s end is exclusive)', () => {
    expect(createdRangeBounds({ from: '2026-02-01', to: '2026-02-28' })).toEqual({ p_created_from: '2026-02-01T00:00:00Z', p_created_to: '2026-03-01T00:00:00.000Z' })
  })

  it('leaves out an open end and anything that is not a date', () => {
    expect(createdRangeBounds({ from: '2026-02-01' })).toEqual({ p_created_from: '2026-02-01T00:00:00Z' })
    expect(createdRangeBounds({ from: 'yesterday', to: '' })).toEqual({})
  })
})

describe('USERS_TABLE', () => {
  it('reads the accounts list from a URL and keeps a hand-edited one safe', () => {
    const state = parseTableState({ status: 'deactivated', role: 'editor', from: '2026-01-01', sort: 'name.desc', page: 2 }, USERS_TABLE)
    expect(state.filters).toEqual({ status: 'deactivated', role: 'editor', from: '2026-01-01' })
    expect(state.sort).toEqual({ key: 'name', dir: 'desc' })
    expect(tableStateToSearch(state, USERS_TABLE)).toEqual({ status: 'deactivated', role: 'editor', from: '2026-01-01', sort: 'name.desc', page: 2 })
    expect(parseTableState({ status: 'banned', role: 'owner', from: 'x', sort: 'password.asc' }, USERS_TABLE)).toMatchObject({ filters: {}, sort: USERS_TABLE.defaultSort })
  })
})
