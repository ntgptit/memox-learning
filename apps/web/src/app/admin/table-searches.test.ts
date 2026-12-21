import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { validateAuditSearch, validateUsersSearch } from './table-searches'

const features = new URL('../../features/', import.meta.url)
const routes = new URL('../../routes/', import.meta.url)

function collectTsx(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? collectTsx(new URL(`${entry.name}/`, dir)) : entry.name.endsWith('.tsx') ? [new URL(entry.name, dir)] : []))
}

describe('the routes of the admin data tables', () => {
  const tableScreens = readdirSync(features, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const screensDir = new URL(`${entry.name}/screens/`, features)
      try {
        return readdirSync(screensDir)
          .filter((name) => name.endsWith('-screen.tsx'))
          .filter((name) => readFileSync(new URL(name, screensDir), 'utf8').includes('useTableUrlState('))
      } catch {
        return []
      }
    })
  const sources = collectTsx(routes).map((file) => ({ path: fileURLToPath(file).replaceAll('\\', '/'), text: readFileSync(file, 'utf8') }))

  it('keeps validateSearch on the routes of the accounts list and the audit log', () => {
    const text = (name: string) => sources.find((source) => source.path.endsWith(`/routes/_admin/admin/${name}`))?.text ?? ''
    expect(text('users.index.tsx')).toContain('validateSearch: validateUsersSearch')
    expect(text('audit.tsx')).toContain('validateSearch: validateAuditSearch')
  })

  it.each(tableScreens.length > 0 ? tableScreens : ['(none yet)'])('%s is mounted by a route that declares validateSearch', (name) => {
    if (name === '(none yet)') return
    const screen = name.replace(/\.tsx$/, '')
    const owners = sources.filter((source) => source.text.includes(`screens/${screen}'`))
    expect(owners.length, `no route mounts ${name}`).toBeGreaterThan(0)
    for (const owner of owners) expect(owner.text, `${owner.path} must declare validateSearch`).toContain('validateSearch')
  })
})

describe('table-searches', () => {
  it('keeps the query of the accounts list and the audit log in the address, and nothing else', () => {
    expect(validateUsersSearch({ status: 'active', sort: 'name.asc', page: '2', next: '/x' })).toEqual({ status: 'active', sort: 'name.asc', page: 2 })
    expect(validateAuditSearch({ action: 'role.granted', period: '7d', target: 'u1', q: 'a' })).toEqual({ q: 'a', action: 'role.granted', period: '7d', target: 'u1' })
  })
})
