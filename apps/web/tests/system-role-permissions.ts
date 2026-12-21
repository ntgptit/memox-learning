/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const migration = (name: string) => readFileSync(resolve(import.meta.dirname, '../../../supabase/migrations', name), 'utf8')
const seed = migration('20261213130100_seed_permissions.sql')
const split = migration('20261213170000_seed_split_permissions.sql')
const dropped = migration('20261213170400_drop_split_permissions.sql')
const adminRolesManage = migration('20261213180100_seed_admin_roles_manage.sql')
const LETTER = { super_admin: 'S', admin: 'A', editor: 'E', teacher: 'T' } as const

export type SystemRole = keyof typeof LETTER

const seeded = [...seed.matchAll(/\('([a-z_]+\.[a-z_.]+)', '([SAET]+)'\)/g)].map((match) => ({ code: match[1] ?? '', letters: match[2] ?? '' }))
const splitPairs = [...split.matchAll(/\('([a-z_]+\.[a-z_.]+)', '([a-z_]+\.[a-z_.]+)'\)/g)].map((match) => ({ from: match[1] ?? '', to: match[2] ?? '' }))
const removed = new Set([...(/delete from public\.permissions where code in \(([^)]*)\)/.exec(dropped)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1] ?? ''))

const added = [...adminRolesManage.matchAll(/values \('(admin|editor|teacher|super_admin)', '([a-z_]+\.[a-z_.]+)'\)/g)].map((match) => ({ role: (match[1] ?? 'admin') as keyof typeof LETTER, code: match[2] ?? '' }))

const holders = [
  ...seeded,
  ...splitPairs.map((pair) => ({ code: pair.to, letters: seeded.find((row) => row.code === pair.from)?.letters ?? '' })),
]
  .filter((row) => !removed.has(row.code))
  .map((row) => ({ code: row.code, letters: row.letters + added.filter((grant) => grant.code === row.code).map((grant) => LETTER[grant.role]).join('') }))

export function permissionsOf(...roles: SystemRole[]): string[] {
  return holders.filter((row) => roles.some((role) => row.letters.includes(LETTER[role]))).map((row) => row.code)
}
