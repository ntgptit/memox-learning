/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { findOldRoutineNames, findRoutineNames, findUnknownRoutineNames } from './rpc-names'

const repoRoot = fileURLToPath(new URL('../../../../../', import.meta.url))
const signatures = JSON.parse(readFileSync(join(repoRoot, 'docs/backend-migration/rpc-signatures.json'), 'utf8')) as { routines: Record<string, unknown> }
const known = new Set(Object.keys(signatures.routines))
const oldNames = new Set(
  readFileSync(join(repoRoot, 'docs/backend-migration/routine-mapping.csv'), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.split(',')[0] ?? ''),
)

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name === 'dist') return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.(ts|tsx|mts)$/.test(entry.name) && !entry.name.endsWith('.gen.ts') ? [path] : []
  })
}

const files = ['apps/web/src', 'apps/web/e2e', 'apps/web/tests', 'supabase/functions'].flatMap((folder) => sources(join(repoRoot, folder)))
const scanned = files
  .filter((file) => !/infrastructure[\\/]supabase[\\/]rpc-names(\.test)?\.ts$/.test(file))
  .map((file) => ({ path: relative(repoRoot, file), text: readFileSync(file, 'utf8') }))

describe('the routine names the app sends', () => {
  it('reads the live routine list and the mapping', () => {
    expect(known.size).toBe(461)
    expect(oldNames.size).toBe(364)
    expect(scanned.length).toBeGreaterThan(200)
  })

  it('all exist in the database', () => {
    const unknown = scanned.flatMap(({ path, text }) => findUnknownRoutineNames(text, known).map((name) => `${path}: ${name}`))
    expect(unknown).toEqual([])
  })

  it('include no old name', () => {
    const old = scanned.flatMap(({ path, text }) => findOldRoutineNames(text, oldNames).map((name) => `${path}: ${name}`))
    expect(old).toEqual([])
  })

  it('call at least the routines the app is known to use', () => {
    const used = new Set(scanned.flatMap(({ text }) => findRoutineNames(text)))
    for (const name of ['fc_accounts_initialize_my_account', 'fc_accounts_list_my_roles', 'fc_admin_get_dashboard_stats']) expect(used.has(name)).toBe(true)
  })
})

describe('the checks themselves (shown red on a deliberate mistake)', () => {
  it('flags a name that is not in the database', () => {
    expect(findUnknownRoutineNames("client.rpc('fc_accounts_list_my_rolez')", known)).toEqual(['fc_accounts_list_my_rolez'])
    expect(findUnknownRoutineNames("fetch('/rest/v1/rpc/fc_admin_get_dashboard_statz')", known)).toEqual(['fc_admin_get_dashboard_statz'])
    expect(findUnknownRoutineNames("client.rpc('fc_accounts_list_my_roles')", known)).toEqual([])
  })

  it('flags an old name left as a call or an address, and ignores the same word elsewhere', () => {
    expect(findOldRoutineNames("client.rpc('my_roles')", oldNames)).toEqual(['my_roles'])
    expect(findOldRoutineNames('page.route(/rpc\\/my_roles/)', oldNames)).toEqual(['my_roles'])
    expect(findOldRoutineNames('private notify() { return record.is_super_admin }', oldNames)).toEqual([])
  })
})
