// Self-test of reconcile-appendix.ts on synthetic fixtures (generated into a temporary workspace).
// Usage: node tools/ebook-pipeline/reconcile-fixtures/run.mjs
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const tmp = mkdtempSync(join(os.tmpdir(), 'memox-ebook-reconcile-'))

try {
  const workspace = join(tmp, 'workspace')
  mkdirSync(join(workspace, 'book-3'), { recursive: true })
  copyFileSync(join(here, '..', 'fixtures', 'synthetic-books.json'), join(workspace, 'books.json'))

  const casesDir = join(tmp, 'cases')
  const py = process.platform === 'win32' ? 'python' : 'python3'
  const gen = spawnSync(py, [join(here, 'make.py'), '--out', casesDir], { encoding: 'utf8' })
  if (gen.status !== 0) {
    console.error('make.py failed:\n', gen.stdout, gen.stderr)
    process.exit(1)
  }

  const env = { ...process.env, EBOOK_WORKSPACE: workspace, EBOOK_BOOKS_JSON: join(workspace, 'books.json') }
  const expected = JSON.parse(readFileSync(join(casesDir, 'expected.json'), 'utf8'))
  let failed = 0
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
  console.log(failed ? `${failed} case(s) failed` : `reconcile fixtures OK (${Object.keys(expected).length} cases)`)
  process.exit(failed ? 1 : 0)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
