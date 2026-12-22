// Runs verify-chapter.ts on all synthetic fixtures (generated into a temporary workspace)
// plus checks PendingValueError on unconfigured books and missing --book usage.
// Usage: node tools/ebook-pipeline/fixtures/run-fixtures.mjs
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const verifier = join(here, '..', 'verify-chapter.ts')
const tmp = mkdtempSync(join(os.tmpdir(), 'memox-ebook-fixtures-'))

try {
  const workspace = join(tmp, 'workspace')
  mkdirSync(join(workspace, 'book-3'), { recursive: true })
  copyFileSync(join(here, 'synthetic-books.json'), join(workspace, 'books.json'))
  copyFileSync(join(here, 'synthetic-track-map.json'), join(workspace, 'book-3', 'track-map.json'))

  const fixtureOut = join(tmp, 'cases')
  const py = process.platform === 'win32' ? 'python' : 'python3'
  const gen = spawnSync(py, [join(here, 'make-fixtures.py'), '--out', fixtureOut], { encoding: 'utf8' })
  if (gen.status !== 0) {
    console.error('make-fixtures.py failed:\n', gen.stdout, gen.stderr)
    process.exit(1)
  }

  const env = { ...process.env, EBOOK_WORKSPACE: workspace, EBOOK_BOOKS_JSON: join(workspace, 'books.json') }
  const expected = JSON.parse(readFileSync(join(fixtureOut, 'expected.json'), 'utf8'))
  let failed = 0
  const ALWAYS = new Set(['ERRORS', 'SCHEMA', 'WARNINGS'])

  for (const [name, { expect, tolerate = [], warningOnly = false }] of Object.entries(expected)) {
    const run = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', verifier, '--book', '3', '--unit', 'unit-01', '--unit-dir', join(fixtureOut, name, 'unit-01'), '--skip-asset-check'],
      { encoding: 'utf8', env },
    )
    const out = `${run.stdout}\n${run.stderr}`
    const codes = new Set([...out.matchAll(/^([A-Z][A-Z0-9_]{3,})[(:]/gm)].map((m) => m[1]))
    const extra = [...codes].filter((c) => !expect.includes(c) && !ALWAYS.has(c) && !tolerate.includes(c))
    let ok
    if (expect.length === 0) ok = run.status === 0 && codes.size === 0
    else ok = (warningOnly ? run.status === 0 : run.status !== 0) && expect.every((c) => codes.has(c)) && extra.length === 0
    if (!ok) failed += 1
    console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(8)} ${name.padEnd(36)} expect=[${expect.join(', ')}] exit=${run.status} codes=[${[...codes].sort().join(', ')}]${extra.length ? ` unexpected=[${extra.join(', ')}]` : ''}`)
  }

  const pending = spawnSync(
    process.execPath,
    ['--experimental-strip-types', '--no-warnings', verifier, '--book', '4', '--unit', 'unit-01', '--unit-dir', join(fixtureOut, 'valid', 'unit-01'), '--skip-asset-check'],
    { encoding: 'utf8', env },
  )
  const pendingOk = pending.status === 2 && /^PENDING: .*"units"/m.test(pending.stderr)
  if (!pendingOk) failed += 1
  console.log(`${(pendingOk ? 'PASS' : 'FAIL').padEnd(8)} ${'book-4-pending-units'.padEnd(36)} expect=[PENDING exit 2] exit=${pending.status}`)

  const usage = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', verifier, '--unit', 'unit-01'], { encoding: 'utf8', env })
  const usageOk = usage.status === 1 && /Usage: verify-chapter\.ts --book/.test(usage.stderr)
  if (!usageOk) failed += 1
  console.log(`${(usageOk ? 'PASS' : 'FAIL').padEnd(8)} ${'missing-book-arg'.padEnd(36)} expect=[usage exit 1] exit=${usage.status}`)

  console.log(failed === 0 ? `fixtures OK (${Object.keys(expected).length + 2} cases)` : `${failed} fixture(s) failed`)
  process.exit(failed === 0 ? 0 : 1)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
