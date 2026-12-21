import { describe, expect, it } from 'vitest'

import { validateRoleDraft } from './role-form'

describe('validateRoleDraft', () => {
  const draft = { name: 'Tag editors', description: '', permissions: ['taxonomy.manage'] }

  it('accepts a named role with one permission', () => {
    expect(validateRoleDraft(draft)).toEqual({})
  })

  it('needs a name of 1 to 64 characters after trimming', () => {
    expect(validateRoleDraft({ ...draft, name: '   ' })).toEqual({ name: 'required' })
    expect(validateRoleDraft({ ...draft, name: 'n'.repeat(65) })).toEqual({ name: 'tooLong' })
    expect(validateRoleDraft({ ...draft, name: ` ${'n'.repeat(64)} ` })).toEqual({})
    expect(validateRoleDraft({ ...draft, name: '😀'.repeat(64) })).toEqual({})
  })

  it('caps the description at 500 characters and needs a permission', () => {
    expect(validateRoleDraft({ ...draft, description: 'd'.repeat(501), permissions: [] })).toEqual({ description: 'tooLong', permissions: 'required' })
  })
})
