/**
 * The guard of @memox/ebook-templates on the whole tree: the series rules (ADR-0014, ADR-0015) and the rules of the layers and
 * the patterns of Core (ADR-0011, ADR-0016). Runs in `lint` of the package, so in `pnpm lint`, `pnpm check` and `pnpm gate`.
 *
 *   node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts                      check
 *   node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts --update-baseline    rewrite the baseline (it never grows)
 *   node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts --list [--rule <id>] [--series <folder|core>]
 *                                                                                                      print the findings, `<rule>\t<finding>` per line
 */
import { resolve } from 'node:path'

import { type GuardRun, listFindings, runSeriesConformance, updateSeriesBaseline } from './series-conformance-run.ts'

const args = process.argv.slice(2)
const update = args.includes('--update-baseline')
const list = args.includes('--list')
const valueOf = (name: string): string | undefined => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const filter = { rule: valueOf('--rule'), series: valueOf('--series') }
const filterValues = [filter.rule, filter.series].filter((value) => value !== undefined)
const unknown = args.filter((arg) => !['--update-baseline', '--list', '--rule', '--series', ...filterValues].includes(arg))
const misused = (update && list) || (!list && filterValues.length > 0) || filterValues.some((value) => value.startsWith('--')) || args.at(-1) === '--rule' || args.at(-1) === '--series'
if (unknown.length > 0 || misused) {
  console.error(`ebook guard: ${unknown.length > 0 ? `unknown argument ${unknown.join(' ')}` : 'arguments that do not go together'}; use --update-baseline, or --list [--rule <id>] [--series <folder|core>]`)
  process.exit(2)
}

const started = performance.now()
const pkgRoot = resolve(import.meta.dirname, '..')
if (list) {
  try {
    const lines = listFindings(pkgRoot, filter)
    await new Promise<void>((written) => process.stdout.write(lines.map((line) => `${line}\n`).join(''), () => written()))
    console.error(`ebook guard: ${String(lines.length)} ${lines.length === 1 ? 'finding' : 'findings'} listed`)
    process.exit(0)
  } catch (error) {
    console.error(`ebook guard: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(2)
  }
}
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
