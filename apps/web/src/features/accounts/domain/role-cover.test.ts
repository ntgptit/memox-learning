import { describe, expect, it } from 'vitest'

import { assignablePermissions, coversAccount, coversPermissions, isAdminPermission } from './role-cover'

describe('isAdminPermission', () => {
  it('counts every permission but teach.personal', () => {
    expect(isAdminPermission('users.view')).toBe(true)
    expect(isAdminPermission('teach.personal')).toBe(false)
  })
})

describe('coversPermissions', () => {
  it('needs every admin permission of the set and ignores teach.personal', () => {
    expect(coversPermissions(['users.view'], ['users.view', 'teach.personal'])).toBe(true)
    expect(coversPermissions(['users.view'], ['premium.grant'])).toBe(false)
    expect(coversPermissions([], ['teach.personal'])).toBe(true)
  })
})

describe('coversAccount', () => {
  const permissionsOf = (role: string) => (role === 'money' ? ['premium.grant', 'users.view'] : role === 'tags' ? ['taxonomy.manage'] : [])

  it('needs every admin permission of every role the account holds', () => {
    expect(coversAccount(['taxonomy.manage'], ['tags'], permissionsOf)).toBe(true)
    expect(coversAccount(['taxonomy.manage', 'users.view'], ['tags', 'money'], permissionsOf)).toBe(false)
    expect(coversAccount([], [], permissionsOf)).toBe(true)
  })
})

describe('assignablePermissions', () => {
  it('lists the held admin permissions by module in catalogue order', () => {
    expect(assignablePermissions(['taxonomy.manage', 'teach.personal', 'users.edit', 'users.view'])).toEqual([
      { module: 'users', permissions: ['users.view', 'users.edit'] },
      { module: 'taxonomy', permissions: ['taxonomy.manage'] },
    ])
  })

  it('lists nothing for an account without admin permissions', () => {
    expect(assignablePermissions(['teach.personal'])).toEqual([])
  })
})
