import assert from 'node:assert/strict'
import { test } from 'node:test'

import { docFactProblems, repoDocProblems } from './doc-facts.mjs'

const exists = (path) => ['DESIGN.md', 'supabase/migrations/'].includes(path)

test('flags a README pnpm major that differs from packageManager', () => {
  const problems = docFactProblems({ docs: { 'README.md': 'Yêu cầu: Node 22+, pnpm 10.' }, packageManager: 'pnpm@12.18.0', exists })
  assert.deepEqual(problems, ['README.md: pnpm 10 but packageManager is pnpm@12'])
})

test('flags links and backtick paths to files that do not exist', () => {
  const docs = { 'AGENTS.md': '[a](DESIGN.md) [b](docs/archive/gone.md) `supabase/migrations/` `apps/web/src/old.ts` `apps/web/src/<feature>/`' }
  assert.deepEqual(docFactProblems({ docs, packageManager: 'pnpm@12.0.0', exists }), [
    'AGENTS.md: docs/archive/gone.md does not exist',
    'AGENTS.md: apps/web/src/old.ts does not exist',
  ])
})

test('README.md, AGENTS.md and CLAUDE.md of the repo name only real paths and the pinned pnpm major', () => {
  assert.deepEqual(repoDocProblems(), [])
})

test('every entry of the absent-on-purpose list is named by a checked file', () => {
  assert.deepEqual(repoDocProblems(undefined, new Set()), [
    'AGENTS.md: apps/web/.env.development.local does not exist',
    'CLAUDE.md: docs/superpowers/ does not exist',
  ])
})
