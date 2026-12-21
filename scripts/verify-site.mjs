#!/usr/bin/env node
// `pnpm verify:site` (M26 step 26.7, task 3 of docs/plans/2026-12-12-audit-remediation.md): every line of one route, or the whole site, from the list the
// screen registry generates, in one verify-screen run:
//   pnpm verify:site [--site client|admin|all] [--route <path>] [--loop yes | --final yes] [any other verify:screen flag]
// The list is `python3 -m ui_inventory routes --site <site>` (docs/runbooks/verify-screen.md, "Đo toàn site"); `--route /study` keeps every line whose
// route is exactly /study (every seed and every state recipe; not /study/today). It is written to .verify-screen/site.txt and measured with
// `verify-screen --routes-file`. The build: the `pnpm check:serve` preview when it runs, else the e2e build (reused while valid) on a preview of its own,
// stopped at the end. `--base <url>` measures that server as given. Exit 0 only when SITE SUMMARY lists every planned line, all clean: a route the list
// does not have, or a run that measured fewer lines than planned, is never reported clean.
// Scope (docs/runbooks/verify-screen.md): a screen change measures its routes with --route; the whole site only for components/ui, shared/ui, tokens.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { APP_DIR, E2E_OUT_DIR, readCheckServe } from './browser-check.mjs'
import { ensureE2eBuild } from './e2e-build.mjs'
import { startPreview } from './preview-server.mjs'
import { commandSpec } from './spawn-command.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SITES = ['client', 'admin', 'all']
const LIST_FILE = '.verify-screen/site.txt'

/** `{ site, route, rest }`: rest is every other argument, handed to verify-screen as it is (a flag added there later needs no change here). */
export function parseSiteArgs(argv) {
  const options = { site: 'all', route: '', rest: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    if (flag === '--routes' || flag === '--routes-file') throw new Error(`verify:site measures the generated list: drop ${flag} (use --route <path> for one route)`)
    if (flag !== '--site' && flag !== '--route') {
      options.rest.push(flag)
      continue
    }
    const value = argv[index + 1]
    if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for ${flag}`)
    options[flag.slice(2)] = value
    index += 1
  }
  if (!SITES.includes(options.site)) throw new Error('--site takes client, admin or all')
  if (options.route !== '' && !options.route.startsWith('/')) throw new Error('--route must start with "/", e.g. --route /study')
  return options
}

/** The route of a line: its first word (a sample query included, `/search?q=ne`). */
function routeOf(line) {
  return line.split(/\s+/)[0]
}

/** The lines of a `ui_inventory routes` list to measure: no comment or blank line; with `route`, only that route's lines (its path matches too). */
export function selectLines(text, route) {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('#'))
  if (route === '') return lines
  return lines.filter((line) => {
    const lineRoute = routeOf(line)
    return lineRoute === route || (!route.includes('?') && lineRoute.split('?')[0] === route)
  })
}

/**
 * Exit code and reason from verify-screen's exit code and its SITE SUMMARY. Clean only when the summary is there, lists `planned` lines and says all
 * of them are clean, and verify-screen exited 0. A failure of verify-screen keeps its own code (1 problems, 2 usage, 3 the build changed mid-run).
 */
export function siteVerdict({ code, output, planned }) {
  const at = output.lastIndexOf('SITE SUMMARY')
  const tally = at === -1 ? null : /^(\d+)\/(\d+) routes clean$/m.exec(output.slice(at))
  if (code !== 0) return { code, reason: tally === null ? `verify-screen exited ${code}` : `${tally[1]}/${tally[2]} lines clean (verify-screen exited ${code})` }
  if (tally === null) return { code: 2, reason: 'verify-screen printed no SITE SUMMARY: nothing counts as measured' }
  const [clean, total] = [Number(tally[1]), Number(tally[2])]
  if (planned === 0 || total !== planned) return { code: 2, reason: `the summary covers ${total} line(s), ${planned} were planned` }
  if (clean !== total) return { code: 1, reason: `${clean}/${total} lines clean` }
  return { code: 0, reason: `${clean}/${total} lines clean` }
}

/** The list of `ui_inventory routes --site <site>`, as text. */
function listRoutes(site) {
  const spec = commandSpec('python3', ['-m', 'ui_inventory', 'routes', '--site', site])
  const result = spawnSync(spec.command, spec.args, { cwd: ROOT, encoding: 'utf8', shell: spec.shell, env: { ...process.env, PYTHONPATH: join(ROOT, 'tools/ui-inventory') } })
  if (result.error !== undefined) throw new Error(`ui_inventory routes --site ${site} could not start ${spec.command}: ${result.error.message}`)
  if (result.status !== 0) throw new Error(`ui_inventory routes --site ${site} failed (exit ${result.status}): ${result.stderr}`)
  return result.stdout
}

function writeList(text) {
  const file = join(ROOT, LIST_FILE)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}

/** The server to measure: check:serve when it runs (verify-screen then waits for its build), else the e2e build on a preview of its own. */
async function serve(log) {
  const served = readCheckServe(ROOT)
  if (served !== null) {
    log(`verify:site: measuring the check:serve preview on port ${served.port}`)
    return { base: `http://localhost:${served.port}`, stop: async () => {} }
  }
  const build = ensureE2eBuild({ root: ROOT })
  log(`verify:site: e2e build ${build.reused ? 'reused' : `built in ${(build.buildMs / 1000).toFixed(1)} s`} (${build.reason})`)
  return startPreview(APP_DIR, E2E_OUT_DIR)
}

/** Runs verify-screen with `args`; its output goes to the terminal as it comes and is kept for the verdict. */
function measure(args) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(ROOT, 'scripts/verify-screen.mjs'), ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk; process.stdout.write(chunk) })
    child.once('error', fail)
    child.once('close', (code) => done({ code: code ?? 1, output }))
  })
}

export async function main(argv, deps = { listRoutes, writeList, serve, measure, log: console.log }) {
  const options = parseSiteArgs(argv)
  const lines = selectLines(deps.listRoutes(options.site), options.route)
  if (lines.length === 0) {
    console.error(`verify:site: no line of the list for ${options.route === '' ? `--site ${options.site}` : `--route ${options.route} (--site ${options.site})`}: nothing measured, so nothing is clean`)
    return 2
  }
  const file = deps.writeList(`${lines.join('\n')}\n`)
  deps.log(`verify:site: ${lines.length} line(s) of --site ${options.site}${options.route === '' ? '' : ` for ${options.route}`} → ${file}`)
  const given = options.rest.includes('--base')
  const server = given ? null : await deps.serve(deps.log)
  const started = Date.now()
  try {
    const result = await deps.measure(['--routes-file', file, ...options.rest, ...(server === null ? [] : ['--base', server.base])])
    const verdict = siteVerdict({ ...result, planned: lines.length })
    deps.log(`verify:site: ${verdict.reason} in ${((Date.now() - started) / 1000).toFixed(1)} s`)
    return verdict.code
  } finally {
    await server?.stop()
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(2)
  })
}
