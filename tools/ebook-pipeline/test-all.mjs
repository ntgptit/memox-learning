// Runs all offline test suites for tools/ebook-pipeline (no DB, no network, no copyrighted assets).
// Usage: node tools/ebook-pipeline/test-all.mjs
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const suites = [
  ['cover-id.test.mjs', ['--test', join(here, 'cover-id.test.mjs')]],
  ['text-contrast-checks.test.mjs', ['--test', join(here, 'text-contrast-checks.test.mjs')]],
  ['clipped-boxes.test.mjs', ['--test', join(here, 'clipped-boxes.test.mjs')]],
  ['explanation-marks.test.mjs', ['--test', join(here, 'explanation-marks.test.mjs')]],
  ['selftest.mjs', [join(here, 'selftest.mjs')]],
  ['fixtures/run-fixtures.mjs', [join(here, 'fixtures', 'run-fixtures.mjs')]],
  ['reconcile-fixtures/run.mjs', [join(here, 'reconcile-fixtures', 'run.mjs')]],
]

for (const [label, args] of suites) {
  console.log(`\n=== ${label} ===`)
  const res = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (res.status !== 0) {
    console.error(`FAILED: ${label} (exit ${res.status})`)
    process.exit(res.status ?? 1)
  }
}
console.log(`\nebook-pipeline offline suites OK (${suites.length}/${suites.length})`)
