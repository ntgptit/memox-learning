/// <reference types="node" />
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { PERMISSION_CODES } from './permission-codes'

const migration = (name: string) => readFileSync(new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const insertedCodes = (sql: string, until: RegExp) => {
  const block = new RegExp(`insert into public\\.permissions[\\s\\S]*?values([\\s\\S]*?)${until.source}`, 'i').exec(sql)?.[1] ?? ''
  return [...block.matchAll(/^\s*\('([a-z_.]+)'/gm)].map((match) => match[1] ?? '')
}

describe('PERMISSION_CODES', () => {
  it('is the catalogue the seed migration writes, split by Q7, with no code left out or added', () => {
    const seeded = insertedCodes(migration('20261213130100_seed_permissions.sql'), /\n\ninsert into public\.role_permissions/)
    const split = insertedCodes(migration('20261213170000_seed_split_permissions.sql'), /\n\nupdate public\.permissions/)
    const dropped = /delete from public\.permissions where code in \(([^)]*)\)/.exec(migration('20261213170400_drop_split_permissions.sql'))?.[1] ?? ''
    const removed = new Set([...dropped.matchAll(/'([^']+)'/g)].map((match) => match[1]))
    expect(split).toHaveLength(9)
    expect(removed).toEqual(new Set(['users.manage', 'wallet.adjust']))
    expect([...PERMISSION_CODES].sort()).toEqual([...seeded, ...split].filter((code) => !removed.has(code)).sort())
  })
})
