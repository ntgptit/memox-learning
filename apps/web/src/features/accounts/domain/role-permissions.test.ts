import { describe, expect, it } from 'vitest'

import { canChangeRole, canEditPermissions, isSystemRole } from './role-permissions'

describe('isSystemRole', () => {
  it('knows the four system roles and nothing else', () => {
    expect(['super_admin', 'admin', 'editor', 'teacher'].every(isSystemRole)).toBe(true)
    expect(isSystemRole('grader')).toBe(false)
  })
})

describe('canChangeRole', () => {
  it('leaves admin to whoever manages admins and super_admin to SQL', () => {
    expect(canChangeRole('editor', false)).toBe(true)
    expect(canChangeRole('admin', false)).toBe(false)
    expect(canChangeRole('admin', true)).toBe(true)
    expect(canChangeRole('super_admin', true)).toBe(false)
  })
})

describe('canEditPermissions', () => {
  it('opens the permissions of custom roles, editor and teacher, and leaves super_admin and admin to migrations', () => {
    expect(canEditPermissions({ code: 'custom_1a2b3c4d', isSystem: false })).toBe(true)
    expect(canEditPermissions({ code: 'editor', isSystem: true })).toBe(true)
    expect(canEditPermissions({ code: 'teacher', isSystem: true })).toBe(true)
    expect(canEditPermissions({ code: 'admin', isSystem: true })).toBe(false)
    expect(canEditPermissions({ code: 'super_admin', isSystem: true })).toBe(false)
  })
})
