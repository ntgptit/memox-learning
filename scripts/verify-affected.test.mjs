import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  GOLDEN_ANCHOR_ROUTES,
  foundationTriggerOf,
  isRelevantWebFile,
  main,
  parseAffectedArgs,
  planAffectedRoutes,
} from './verify-affected.mjs'

const SCREENS = [
  {
    id: 'SCR-C-HOME',
    route: '/study',
    route_files: ['apps/web/src/routes/_app/study/index.tsx'],
    impl: ['apps/web/src/features/home/ui/home-view.tsx', 'apps/web/src/features/home/ui/home-next.tsx'],
  },
  {
    id: 'SCR-C-DECKS',
    route: '/decks',
    route_files: ['apps/web/src/routes/_app/decks/index.tsx'],
    impl: ['apps/web/src/features/decks/ui/deck-list-view.tsx', 'apps/web/src/features/decks/ui/deck-tile.tsx'],
  },
  {
    id: 'SCR-C-DECK-MENU',
    parent: 'SCR-C-DECKS',
    impl: ['apps/web/src/features/decks/ui/deck-actions-menu.tsx'],
  },
  {
    id: 'SCR-C-DECK',
    route: '/decks/$deckId',
    route_files: ['apps/web/src/routes/_app/decks/$deckId/index.tsx'],
    impl: ['apps/web/src/features/decks/ui/deck-detail-view.tsx'],
  },
  {
    id: 'SCR-C-REVIEW',
    route: '/decks/$deckId/review',
    impl: ['apps/web/src/features/study/ui/session-view.tsx'],
  },
  {
    id: 'SCR-A-USERS',
    route: '/admin/users',
    impl: ['apps/web/src/features/accounts/ui/users-view.tsx'],
  },
  {
    id: 'SCR-A-EXAM',
    route: '/admin/exams/$examId',
    impl: ['apps/web/src/features/exams/ui/authoring-view.tsx'],
  },
]

const ROUTE_ENTRIES = [
  { screen: 'SCR-C-HOME', key: '/study', path: '/study', profile: 'library', flags: '--signed-in yes --seed library' },
  { screen: 'SCR-C-DECKS', key: '/decks', path: '/decks', profile: 'library', flags: '--signed-in yes --seed library' },
  { screen: 'SCR-C-DECK', key: '/decks/$deckId', path: '/decks/00000000-0000-4000-8000-00000000d002', profile: 'library', flags: '--signed-in yes --seed library' },
  { screen: 'SCR-C-REVIEW', key: '/decks/$deckId/review', path: '/decks/00000000-0000-4000-8000-00000000d002/review', profile: 'session', flags: '--signed-in yes --seed library --reload yes --speech fake' },
  { screen: 'SCR-A-USERS', key: '/admin/users', path: '/admin/users', profile: 'admin', flags: '--signed-in yes --admin yes --rpc admin' },
  { screen: 'SCR-A-EXAM', key: '/admin/exams/$examId', path: '/admin/exams/00000000-0000-4000-8000-0000000e8001', profile: 'admin', flags: '--signed-in yes --admin yes --rpc admin' },
]

const BASE_LINES = ROUTE_ENTRIES.map((entry) => `${entry.path} ${entry.flags}`).join('\n')
const FULL_LINES = [
  BASE_LINES,
  '# state recipes: 1',
  '/study --signed-in yes --seed library --rpc curated --states empty',
].join('\n')

test('parseAffectedArgs parses flags, --max-routes, --final, --base, and positional files', () => {
  const parsed = parseAffectedArgs([
    '--list',
    '--final',
    '--base',
    'origin/main',
    '--max-routes',
    '6',
    '--ui-only',
    'apps\\web\\src\\features\\decks\\ui\\deck-tile.tsx',
  ])
  assert.equal(parsed.list, true)
  assert.equal(parsed.final, true)
  assert.equal(parsed.base, 'origin/main')
  assert.equal(parsed.maxRoutes, 6)
  assert.equal(parsed.uiOnly, true)
  assert.deepEqual(parsed.files, ['apps/web/src/features/decks/ui/deck-tile.tsx'])
  assert.throws(() => parseAffectedArgs(['--max-routes', '0']), /positive integer/)
})

test('isRelevantWebFile skips docs, supabase, tests, /dev lab, and domain/data under --ui-only', () => {
  assert.equal(isRelevantWebFile('docs/architecture/composition-patterns.md'), false)
  assert.equal(isRelevantWebFile('supabase/migrations/20261201000000_add_x.sql'), false)
  assert.equal(isRelevantWebFile('apps/web/src/features/decks/ui/deck-tile.test.tsx'), false)
  assert.equal(isRelevantWebFile('apps/web/src/app/dev/showcase-blueprints.tsx'), false)
  assert.equal(isRelevantWebFile('apps/web/src/features/decks/domain/deck-list-model.ts', { uiOnly: false }), true)
  assert.equal(isRelevantWebFile('apps/web/src/features/decks/domain/deck-list-model.ts', { uiOnly: true }), false)
  assert.equal(foundationTriggerOf('apps/web/src/shared/ui/section-surface.tsx'), 'apps/web/src/shared/ui/section-surface.tsx')
  assert.equal(foundationTriggerOf('apps/web/src/features/decks/ui/deck-tile.tsx'), null)
})

test('planAffectedRoutes maps direct impl, climbs dialog/menu parent to route screen, and uses feature importers', () => {
  const importers = () =>
    new Map([
      ['apps/web/src/features/decks/ui/deck-tile.tsx', new Set(['apps/web/src/features/decks/ui/deck-detail-view.tsx'])],
    ])
  const plan = planAffectedRoutes({
    changedFiles: ['apps/web/src/features/decks/ui/deck-tile.tsx', 'apps/web/src/features/decks/ui/deck-actions-menu.tsx'],
    screens: SCREENS,
    routeEntries: ROUTE_ENTRIES,
    baseLinesText: BASE_LINES,
    fullLinesText: FULL_LINES,
    featureImporters: importers,
  })
  assert.equal(plan.fuseTriggered, false)
  assert.deepEqual(plan.matchedScreens, ['SCR-C-DECK', 'SCR-C-DECKS'])
  assert.deepEqual(plan.routes, ['/decks', '/decks/00000000-0000-4000-8000-00000000d002'])
  assert.equal(plan.lines.length, 2)
})

test('planAffectedRoutes falls back to all screens of the feature folder when an unmapped helper changes', () => {
  const plan = planAffectedRoutes({
    changedFiles: ['apps/web/src/features/decks/ui/new-sub-helper.tsx'],
    screens: SCREENS,
    routeEntries: ROUTE_ENTRIES,
    baseLinesText: BASE_LINES,
    fullLinesText: FULL_LINES,
  })
  assert.equal(plan.fuseTriggered, false)
  assert.deepEqual(plan.routes, ['/decks', '/decks/00000000-0000-4000-8000-00000000d002'])
})

test('planAffectedRoutes triggers Blast-Radius Fuse on foundation files or when route count exceeds maxRoutes', () => {
  const byFoundation = planAffectedRoutes({
    changedFiles: ['apps/web/src/shared/ui/section-surface.tsx'],
    screens: SCREENS,
    routeEntries: ROUTE_ENTRIES,
    baseLinesText: BASE_LINES,
    fullLinesText: FULL_LINES,
  })
  assert.equal(byFoundation.fuseTriggered, true)
  assert.match(byFoundation.fuseReason, /foundation layer/)
  assert.deepEqual(byFoundation.routes, GOLDEN_ANCHOR_ROUTES)
  assert.equal(byFoundation.lines.length, 5)

  const byCount = planAffectedRoutes({
    changedFiles: [
      'apps/web/src/features/home/ui/home-next.tsx',
      'apps/web/src/features/decks/ui/deck-list-view.tsx',
      'apps/web/src/features/accounts/ui/users-view.tsx',
    ],
    screens: SCREENS,
    routeEntries: ROUTE_ENTRIES,
    baseLinesText: BASE_LINES,
    fullLinesText: FULL_LINES,
    maxRoutes: 2,
  })
  assert.equal(byCount.fuseTriggered, true)
  assert.match(byCount.fuseReason, /exceed --max-routes 2/)
  assert.deepEqual(byCount.routes, GOLDEN_ANCHOR_ROUTES)
})

test('planAffectedRoutes includes state recipes only when --final is enabled', () => {
  const loopPlan = planAffectedRoutes({
    changedFiles: ['apps/web/src/features/home/ui/home-next.tsx'],
    screens: SCREENS,
    routeEntries: ROUTE_ENTRIES,
    baseLinesText: BASE_LINES,
    fullLinesText: FULL_LINES,
    final: false,
  })
  assert.equal(loopPlan.lines.length, 1)

  const finalPlan = planAffectedRoutes({
    changedFiles: ['apps/web/src/features/home/ui/home-next.tsx'],
    screens: SCREENS,
    routeEntries: ROUTE_ENTRIES,
    baseLinesText: BASE_LINES,
    fullLinesText: FULL_LINES,
    final: true,
  })
  assert.equal(finalPlan.lines.length, 2)
})

test('main exits 0 immediately without loading inventory or starting a server when only non-web files changed', async () => {
  const calls = []
  const code = await main(['docs/README.md', 'apps/web/src/features/home/ui/home-view.test.tsx'], {
    findBase: () => ({ base: 'origin/main', mergeBase: 'abc' }),
    changedSince: () => [],
    loadInventoryData: () => {
      calls.push('inventory')
      return {}
    },
    featureImporters: () => new Map(),
    writeList: () => '/tmp/affected.txt',
    serve: async () => {
      calls.push('serve')
      return { base: 'http://127.0.0.1:1', stop: async () => {} }
    },
    measure: async () => {
      calls.push('measure')
      return { code: 0, output: '' }
    },
    log: () => {},
  })
  assert.equal(code, 0)
  assert.deepEqual(calls, [])
})

test('main runs verify-screen with --loop yes by default and --final yes when --final is passed', async () => {
  const measured = []
  const deps = {
    findBase: () => ({ base: 'origin/main', mergeBase: 'abc' }),
    changedSince: () => [],
    loadInventoryData: () => ({
      screens: SCREENS,
      routeEntries: ROUTE_ENTRIES,
      baseLinesText: BASE_LINES,
      fullLinesText: FULL_LINES,
    }),
    featureImporters: () => new Map(),
    writeList: () => '/tmp/affected.txt',
    serve: async () => ({ base: 'http://127.0.0.1:4199', stop: async () => {} }),
    measure: async (args) => {
      measured.push(args.join(' '))
      const count = args.includes('--final') ? 2 : 1
      const rows = Array.from({ length: count }, () => '  clean  /study').join('\n')
      return { code: 0, output: `SITE SUMMARY\n${rows}\n${count}/${count} routes clean\n` }
    },
    log: () => {},
  }
  assert.equal(await main(['apps/web/src/features/home/ui/home-next.tsx'], deps), 0)
  assert.equal(await main(['--final', 'apps/web/src/features/home/ui/home-next.tsx'], deps), 0)
  assert.deepEqual(measured, [
    '--routes-file /tmp/affected.txt --loop yes --base http://127.0.0.1:4199',
    '--routes-file /tmp/affected.txt --final yes --base http://127.0.0.1:4199',
  ])
})
