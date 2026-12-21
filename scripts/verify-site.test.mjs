import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { main, parseSiteArgs, selectLines, siteVerdict } from './verify-site.mjs'

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'verify-site.mjs')

const LIST = [
  '# ui_inventory routes --site client: 3 routes',
  '# skipped SCR-S-ROOT-REDIRECT /: Root redirect only',
  '/login',
  '/study --signed-in yes --seed library',
  '/study/today --signed-in yes --seed library',
  '/search?q=ne --signed-in yes --seed library',
  '',
  '# state recipes of docs/screens/route-samples.yaml (states:): 2',
  '/study --signed-in yes --seed library+session --states data',
  '/study --signed-in yes --seed library --rpc curated --states empty',
].join('\n')

test('--route keeps every line of exactly that route (every seed and state recipe), never a longer route or a comment', () => {
  assert.deepEqual(selectLines(LIST, '/study'), [
    '/study --signed-in yes --seed library',
    '/study --signed-in yes --seed library+session --states data',
    '/study --signed-in yes --seed library --rpc curated --states empty',
  ])
  assert.deepEqual(selectLines(LIST, '/study/today'), ['/study/today --signed-in yes --seed library'])
  // A route with a sample query is found by its path too.
  assert.deepEqual(selectLines(LIST, '/search'), ['/search?q=ne --signed-in yes --seed library'])
  assert.deepEqual(selectLines(LIST, '/stud'), [])
})

test('without --route every line is kept, and no comment or blank line is', () => {
  const lines = selectLines(LIST, '')
  assert.equal(lines.length, 6)
  assert.ok(lines.every((line) => line.startsWith('/')))
})

test('parseSiteArgs reads --site and --route and hands every other flag to verify-screen as it is', () => {
  assert.deepEqual(parseSiteArgs([]), { site: 'all', route: '', rest: [] })
  assert.deepEqual(parseSiteArgs(['--site', 'client', '--route', '/study', '--final', 'yes']), { site: 'client', route: '/study', rest: ['--final', 'yes'] })
  // Flags verify-site does not know (a later --rpc-fail, --phone-height) go through untouched.
  assert.deepEqual(parseSiteArgs(['--loop', 'yes', '--phone-height', '640', '--rpc-fail', 'a,b']).rest, ['--loop', 'yes', '--phone-height', '640', '--rpc-fail', 'a,b'])
})

test('parseSiteArgs refuses what would measure something else than the list', () => {
  assert.throws(() => parseSiteArgs(['--site', 'teacher']), /--site takes client, admin or all/)
  assert.throws(() => parseSiteArgs(['--route', 'study']), /--route must start with "\/"/)
  assert.throws(() => parseSiteArgs(['--route']), /Missing value for --route/)
  assert.throws(() => parseSiteArgs(['--routes', '/a,/b']), /--routes/)
  assert.throws(() => parseSiteArgs(['--routes-file', 'x.txt']), /--routes-file/)
})

const summary = (entries, clean) => ['route /x', 'RESULT: clean', 'SITE SUMMARY', ...entries, `${clean}/${entries.length} routes clean`, ''].join('\n')

test('the verdict follows SITE SUMMARY: clean only when every planned line is in it and clean', () => {
  assert.equal(siteVerdict({ code: 0, output: summary(['  clean  /a', '  clean  /b'], 2), planned: 2 }).code, 0)
  const red = siteVerdict({ code: 1, output: summary(['  clean  /a', '  2 problem(s)  /b'], 1), planned: 2 })
  assert.equal(red.code, 1)
  assert.match(red.reason, /1\/2/)
})

test('the verdict is never clean without a summary, with fewer rows than planned, or when verify-screen failed', () => {
  assert.notEqual(siteVerdict({ code: 0, output: 'RESULT: clean\n', planned: 1 }).code, 0)
  assert.notEqual(siteVerdict({ code: 0, output: summary(['  clean  /a'], 1), planned: 2 }).code, 0)
  assert.notEqual(siteVerdict({ code: 0, output: summary([], 0), planned: 0 }).code, 0)
  // verify-screen exited 0 but its summary is not all clean (Reviewer PR #772: deleting the clean !== total line left every test green).
  assert.notEqual(siteVerdict({ code: 0, output: summary(['  clean  /a', '  2 problem(s)  /b'], 1), planned: 2 }).code, 0)
  // A run made invalid by a rebuild (exit 3) stays invalid even when its summary says clean.
  assert.equal(siteVerdict({ code: 3, output: summary(['  clean  /a'], 1), planned: 1 }).code, 3)
})

test('a --route no line has fails before anything is built or measured', async () => {
  const calls = []
  const deps = {
    listRoutes: () => LIST,
    writeList: () => calls.push('write'),
    serve: async () => { calls.push('serve'); return { base: 'http://127.0.0.1:1', stop: async () => {} } },
    measure: async () => { calls.push('measure'); return { code: 0, output: '' } },
    log: () => {},
  }
  const code = await main(['--route', '/no-such-route'], deps)
  assert.notEqual(code, 0)
  assert.deepEqual(calls, [])
})

test('a run measures the selected lines on the served build and stops the server it started', async () => {
  const calls = []
  let written = ''
  const deps = {
    listRoutes: (site) => { calls.push(`list ${site}`); return LIST },
    writeList: (text) => { written = text; return '/tmp/site.txt' },
    serve: async () => { calls.push('serve'); return { base: 'http://127.0.0.1:9', stop: async () => calls.push('stop') } },
    measure: async (args) => { calls.push(['measure', ...args].join(' ')); return { code: 0, output: summary(['  clean  /study', '  clean  /study', '  clean  /study'], 3) } },
    log: () => {},
  }
  const code = await main(['--site', 'client', '--route', '/study', '--final', 'yes'], deps)
  assert.equal(code, 0)
  assert.equal(written.trim().split('\n').length, 3)
  assert.deepEqual(calls, ['list client', 'serve', 'measure --routes-file /tmp/site.txt --final yes --base http://127.0.0.1:9', 'stop'])
})

test('a --base on the command line is measured as given: no server is started', async () => {
  const calls = []
  const deps = {
    listRoutes: () => LIST,
    writeList: () => '/tmp/site.txt',
    serve: async () => { calls.push('serve'); return { base: 'x', stop: async () => {} } },
    measure: async (args) => { calls.push(args.join(' ')); return { code: 0, output: summary(['  clean  /login'], 1) } },
    log: () => {},
  }
  assert.equal(await main(['--route', '/login', '--base', 'http://localhost:4174'], deps), 0)
  assert.deepEqual(calls, ['--routes-file /tmp/site.txt --base http://localhost:4174'])
})

test('the command itself exits non-zero and never prints a clean verdict for a route the list does not have', () => {
  const result = spawnSync(process.execPath, [SCRIPT, '--route', '/no-such-route-anywhere'], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /no line of the list/)
  assert.doesNotMatch(result.stdout, /clean/)
})
