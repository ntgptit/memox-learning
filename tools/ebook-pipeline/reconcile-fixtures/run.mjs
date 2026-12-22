// Self-test of reconcile-appendix.ts on synthetic fixtures (generated into a temporary workspace)
// plus empty-root failure (B29), missing-config diagnosis (N06), and unmarked-dir refusal (B42).
// Always cleans temp dir in finally (no process.exit inside try).
// Usage: node tools/ebook-pipeline/reconcile-fixtures/run.mjs
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const tmp = mkdtempSync(join(os.tmpdir(), 'memox-ebook-reconcile-'))

try {
  const workspace = join(tmp, 'workspace')
  mkdirSync(join(workspace, 'book-3'), { recursive: true })
  copyFileSync(join(here, '..', 'fixtures', 'synthetic-books.json'), join(workspace, 'books.json'))

  const py = process.platform === 'win32' ? 'python' : 'python3'
  let failed = 0

  // B42 guard: make.py MUST refuse preexisting non-empty directory without ownership marker.
  const unmarked = join(tmp, 'unmarked')
  mkdirSync(unmarked, { recursive: true })
  const sentinel = join(unmarked, 'keep.txt')
  writeFileSync(sentinel, 'preserve-me\n')
  const ref = spawnSync(py, [join(here, 'make.py'), '--out', unmarked], { encoding: 'utf8' })
  const refOk = ref.status !== 0 && existsSync(sentinel) && readFileSync(sentinel, 'utf8') === 'preserve-me\n'
  if (!refOk) failed++
  console.log(`${refOk ? 'ok  ' : 'FAIL'} b42-unmarked-dir-refused: exit ${ref.status}`)

  const casesDir = join(tmp, 'cases')
  const gen = spawnSync(py, [join(here, 'make.py'), '--out', casesDir], { encoding: 'utf8' })
  if (gen.status !== 0) {
    console.error('make.py failed:\n', gen.stdout, gen.stderr)
    process.exitCode = 1
  } else {
    const env = { ...process.env, EBOOK_WORKSPACE: workspace, EBOOK_BOOKS_JSON: join(workspace, 'books.json') }
    const expected = JSON.parse(readFileSync(join(casesDir, 'expected.json'), 'utf8'))
    for (const [name, gaps] of Object.entries(expected)) {
      const r = spawnSync(
        process.execPath,
        [
          '--experimental-strip-types',
          '--no-warnings',
          join(here, '..', 'reconcile-appendix.ts'),
          '--book',
          '3',
          '--root',
          join(casesDir, name),
          '--track-map',
          join(casesDir, 'track-map.json'),
          '--vocab-index',
          join(casesDir, name, 'vocab-index.json'),
          'unit-01',
        ],
        { encoding: 'utf8', env },
      )
      let report
      try {
        report = JSON.parse(r.stdout)[0]
      } catch {
        console.log(`FAIL ${name}: no report\n${r.stdout}${r.stderr}`)
        failed++
        continue
      }
      const found = Object.keys(report).filter((k) => k.endsWith('Gaps') && report[k].length > 0)
      const ok = gaps.length === 0 ? r.status === 0 && found.length === 0 : r.status === 1 && found.join() === gaps.join()
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: exit ${r.status}, gaps ${JSON.stringify(found)}${ok ? '' : ` expected ${JSON.stringify(gaps)}\n${r.stdout}`}`)
      if (!ok) failed++
    }

    // B29: empty root directory with zero unit-* dirs MUST fail (exit != 0), never silently pass!
    const emptyRoot = join(tmp, 'empty-root')
    mkdirSync(emptyRoot, { recursive: true })
    const emptyRun = spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings',
        join(here, '..', 'reconcile-appendix.ts'),
        '--book',
        '3',
        '--root',
        emptyRoot,
        '--track-map',
        join(casesDir, 'track-map.json'),
        '--vocab-index',
        join(casesDir, 'valid', 'vocab-index.json'),
      ],
      { encoding: 'utf8', env },
    )
    const emptyOk = emptyRun.status !== 0 && /No unit-NN directories found/i.test(emptyRun.stderr)
    if (!emptyOk) failed++
    console.log(`${emptyOk ? 'ok  ' : 'FAIL'} b29-empty-root-fails: exit ${emptyRun.status}`)

    // N06: missing books.json reports ConfigMissingError diagnosis instead of generic usage.
    const missingCfg = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', join(here, '..', 'reconcile-appendix.ts'), '--book', '3'],
      { encoding: 'utf8', env: { ...process.env, EBOOK_BOOKS_JSON: join(tmp, 'does-not-exist.json'), EBOOK_WORKSPACE: tmp } },
    )
    const missingCfgOk = missingCfg.status !== 0 && /Missing books\.json/.test(missingCfg.stderr)
    if (!missingCfgOk) failed++
    console.log(`${missingCfgOk ? 'ok  ' : 'FAIL'} n06-missing-config-diagnosis: exit ${missingCfg.status}`)

    const total = Object.keys(expected).length + 3
    console.log(failed ? `${failed} case(s) failed` : `reconcile fixtures OK (${total} cases)`)
    process.exitCode = failed ? 1 : 0
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
