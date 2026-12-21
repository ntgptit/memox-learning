import { describe, expect, it } from 'vitest'

import { databaseDriverFor } from './database'

describe('databaseDriverFor', () => {
  it('keeps WA-SQLite in the browser', () => {
    expect(databaseDriverFor('web')).toBe('wa-sqlite')
  })

  it('uses native SQLite in the Android and iOS apps', () => {
    expect(databaseDriverFor('android')).toBe('capacitor-sqlite')
    expect(databaseDriverFor('ios')).toBe('capacitor-sqlite')
  })
})
