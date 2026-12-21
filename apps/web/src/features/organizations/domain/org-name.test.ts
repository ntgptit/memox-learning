import { describe, expect, it } from 'vitest'

import { checkOrgName, ORG_NAME_MAX } from './org-name'

describe('checkOrgName (ORG-05)', () => {
  it('asks for a name when it is empty or only spaces', () => {
    expect(checkOrgName('', 'Cũ')).toEqual({ ok: false, problem: 'required' })
    expect(checkOrgName('   ', 'Cũ')).toEqual({ ok: false, problem: 'required' })
  })

  it('refuses a name longer than 120 characters after trimming', () => {
    expect(ORG_NAME_MAX).toBe(120)
    expect(checkOrgName('x'.repeat(121), 'Cũ')).toEqual({ ok: false, problem: 'too_long' })
    expect(checkOrgName(` ${'x'.repeat(120)} `, 'Cũ')).toEqual({ ok: true, name: 'x'.repeat(120) })
  })

  it('says unchanged when the trimmed name is the current one', () => {
    expect(checkOrgName('  Cũ  ', 'Cũ')).toEqual({ ok: false, problem: 'unchanged' })
  })

  it('returns the trimmed new name', () => {
    expect(checkOrgName(' Mới ', 'Cũ')).toEqual({ ok: true, name: 'Mới' })
  })
})
