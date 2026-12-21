import { describe, expect, it } from 'vitest'

import { defaultSiteOf } from './default-site'

describe('defaultSiteOf', () => {
  it('reads the remembered site from user_metadata', () => {
    expect(defaultSiteOf({ user_metadata: { default_site: 'admin' } })).toBe('admin')
    expect(defaultSiteOf({ user_metadata: { default_site: 'client' } })).toBe('client')
  })

  it('means "ask" when nothing valid is remembered', () => {
    expect(defaultSiteOf({ user_metadata: {} })).toBe('ask')
    expect(defaultSiteOf({ user_metadata: { default_site: 'ask' } })).toBe('ask')
    expect(defaultSiteOf({ user_metadata: { default_site: 'elsewhere' } })).toBe('ask')
    expect(defaultSiteOf(null)).toBe('ask')
  })
})
