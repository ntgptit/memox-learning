import assert from 'node:assert/strict'
import { test } from 'node:test'

import { changedWebSources, planQuickCheck, splitTestTargets } from './quick-check.mjs'

const ids = (steps) => steps.map((step) => step.id)

test('only existing TypeScript sources of apps/web are linted, relative to apps/web', () => {
  const files = [
    'apps/web/src/features/accounts/ui/users-table.tsx',
    'apps/web/src/features/admin/ui/gone.tsx',
    'apps/web/src/app/routeTree.gen.ts',
    'apps/web/src/globals.d.ts',
    'apps/web/src/index.css',
    'docs/plans/wbs.md',
    'scripts/gate.mjs',
  ]
  const exists = (file) => !file.endsWith('gone.tsx')
  assert.deepEqual(changedWebSources(files, exists), ['src/features/accounts/ui/users-table.tsx'])
})

test('nothing changed in apps/web means no steps', () => {
  assert.deepEqual(planQuickCheck({ sources: [] }), [])
})

test('tier 1 is the default: lint, structure, UI rules and typecheck', () => {
  assert.deepEqual(ids(planQuickCheck({ sources: ['src/a.tsx'] })), ['lint', 'structure', 'ui-rules', 'typecheck'])
})

test('tier 0 stops after lint, structure and UI rules', () => {
  assert.deepEqual(ids(planQuickCheck({ sources: ['src/a.tsx'], tier: 0 })), ['lint', 'structure', 'ui-rules'])
})

test('lint gets the changed files', () => {
  const [lint] = planQuickCheck({ sources: ['src/a.tsx', 'src/b.ts'] })
  assert.deepEqual(lint.args, ['oxlint', '--deny-warnings', 'src/a.tsx', 'src/b.ts'])
})

test('feature folders run as folders, shared code goes through vitest related', () => {
  const sources = ['src/features/exams/ui/a.tsx', 'src/features/exams/ui/b.tsx', 'src/features/classes/ui/c.tsx', 'src/shared/ui/page-header.tsx']
  assert.deepEqual(splitTestTargets(sources), { folders: ['src/features/classes', 'src/features/exams'], related: ['src/shared/ui/page-header.tsx'] })
  const steps = planQuickCheck({ sources, tier: 2 })
  assert.deepEqual(ids(steps), ['lint', 'structure', 'ui-rules', 'typecheck', 'feature-tests', 'related-tests'])
  assert.deepEqual(steps.find((step) => step.id === 'feature-tests').args, ['vitest', 'run', '--passWithNoTests', 'src/features/classes', 'src/features/exams'])
})

test('the UI rules run check-ui from apps/web', () => {
  const step = planQuickCheck({ sources: ['src/a.tsx'], tier: 0 }).find((item) => item.id === 'ui-rules')
  assert.equal(step.node, true)
  assert.deepEqual(step.args, ['../../scripts/check-ui.mjs'])
})

test('no step runs the removed Astryx doctor or markup guard', () => {
  const steps = planQuickCheck({ sources: ['src/a.tsx'], tier: 2 })
  assert.equal(steps.some((step) => step.id === 'doctor' || step.id === 'markup-guard'), false)
  assert.equal(steps.some((step) => step.args.includes('astryx')), false)
})
