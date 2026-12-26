/**
 * The guard of @memox/ebook-templates on the whole tree: the series rules (ADR-0014, ADR-0015) and the rules of the layers and
 * the patterns of Core (ADR-0011, ADR-0016). Runs in `lint` of the package, so in `pnpm lint`, `pnpm check` and `pnpm gate`.
 *
 *   node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts                      check
 *   node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts --update-baseline    rewrite the baseline (it never grows)
 */
import { resolve } from 'node:path'

import { type GuardRun, runSeriesConformance, updateSeriesBaseline } from './series-conformance-run.ts'

const args = process.argv.slice(2)
const update = args.includes('--update-baseline')
const unknown = args.filter((arg) => arg !== '--update-baseline')
if (unknown.length > 0) {
  console.error(`ebook guard: unknown argument ${unknown.join(' ')}; the only one is --update-baseline`)
  process.exit(2)
}

const started = performance.now()
const pkgRoot = resolve(import.meta.dirname, '..')
const result: GuardRun & { written?: boolean } = update ? updateSeriesBaseline(pkgRoot) : runSeriesConformance(pkgRoot)
const seconds = ((performance.now() - started) / 1000).toFixed(1)

for (const failure of result.failures) {
  console.error(`\n✗ ${failure.title}`)
  for (const line of failure.lines) console.error(`    ${line}`)
}
for (const line of result.skipped) console.error(`! ${line}`)

const failed = result.failures.length > 0
const verdict = failed ? `FAILED (${String(result.failures.length)} ${result.failures.length === 1 ? 'check' : 'checks'})` : update ? 'baseline rewritten' : 'OK'
const report = `${failed ? '\n' : ''}ebook guard: ${verdict}: ${result.summary}, ${seconds} s`
if (failed) console.error(report)
else console.log(report)
process.exit(failed ? 1 : 0)
