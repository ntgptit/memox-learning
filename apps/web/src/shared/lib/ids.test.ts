import { describe, expect, it } from 'vitest'

import { isUuid, nameBasedId, newId } from './ids'

describe('ids', () => {
  it('creates distinct UUIDs that pass the shared pattern', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newId()))
    expect(ids.size).toBe(50)
    for (const id of ids) expect(isUuid(id)).toBe(true)
  })

  it('accepts any 8-4-4-4-12 hex id in any case, like the database', () => {
    expect(isUuid('ABCDEF12-ABCD-4ABC-8ABC-ABCDEF123456')).toBe(true)
    expect(isUuid('00000000-0000-0000-0000-000000000000')).toBe(true)
  })

  it.each(['', 'deck-1', '123', 'abcdef12-abcd-4abc-8abc-abcdef12345', 42, null])('rejects %p', (value) => {
    expect(isUuid(value)).toBe(false)
  })
})

describe('nameBasedId', () => {
  it('matches the RFC 4122 v5 reference (DNS namespace, www.example.com)', async () => {
    expect(await nameBasedId('www.example.com', '6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2')
  })

  it('is stable per name and differs between names', async () => {
    const first = await nameBasedId('owner:appearance.theme')
    expect(await nameBasedId('owner:appearance.theme')).toBe(first)
    expect(await nameBasedId('owner:ui.locale')).not.toBe(first)
    expect(isUuid(first)).toBe(true)
  })
})
