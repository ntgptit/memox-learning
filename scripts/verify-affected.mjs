#!/usr/bin/env node
/**
 * Surgical affected-screen browser geometry verifier (Phase 4 Tier 2, ~5–10s).
 *
 *   pnpm verify:affected                                  routes affected vs base branch (--loop yes)
 *   pnpm verify:affected <files…>                         routes affected by explicit repo-relative files
 *   pnpm verify:affected --list [files…]                  print file -> screen -> route plan, run nothing
 *   pnpm verify:affected --final [files…]                 upgrade from --loop yes to --final yes (includes state recipes)
 *   pnpm verify:affected --base <ref>                     compare against another git base ref
 *   pnpm verify:affected --max-routes <n>                 blast-radius fuse threshold (default 8)
 *   pnpm verify:affected --ui-only                        skip non-layout layers (domain/, data/) in addition to tests/docs
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { APP_DIR, E2E_OUT_DIR, readCheckServe } from './browser-check.mjs'
import { changedSince, findBase } from './e2e-affected.mjs'
import { ensureE2eBuild } from './e2e-build.mjs'
import { startPreview } from './preview-server.mjs'
import { commandSpec } from './spawn-command.mjs'
import { siteVerdict } from './verify-site.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LIST_FILE = '.verify-screen/affected.txt'

export const DEFAULT_MAX_ROUTES = 8

export const GOLDEN_ANCHOR_ROUTES = [
  '/study',
  '/decks',
  '/decks/00000000-0000-4000-8000-00000000d002/review',
  '/admin/users',
  '/admin/exams/00000000-0000-4000-8000-0000000e8001',
]

const FOUNDATION_PREFIXES = [
  'apps/web/src/shared/styles/',
  'apps/web/src/components/ui/',
  'apps/web/src/shared/ui/',
  'apps/web/src/app/shell/',
  'apps/web/src/app/admin/',
]

const FOUNDATION_EXACT = new Set([
  'apps/web/src/index.css',
  'apps/web/index.html',
])

const SHARED_RUNTIME_PREFIXES = [
  'apps/web/src/shared/',
  'apps/web/src/app/layout/',
  'apps/web/src/app/providers/',
  'apps/web/src/l10n/',
]

export function normalizeRepoPath(file) {
  return file.replaceAll('\\', '/').replace(/^\.\//, '')
}

/** Parses CLI flags and positional file arguments. */
export function parseAffectedArgs(argv) {
  const options = {
    list: false,
    final: false,
    uiOnly: false,
    base: undefined,
    server: undefined,
    maxRoutes: DEFAULT_MAX_ROUTES,
    files: [],
    rest: [],
  }
  const passthroughWithValue = new Set(['--shots', '--out', '--widths', '--modes', '--parallel', '--phone-height', '--text-size'])

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--list') {
      options.list = true
      continue
    }
    if (arg === '--ui-only') {
      options.uiOnly = true
      continue
    }
    if (arg === '--final' || arg === '--loop') {
      const next = argv[index + 1]
      const boolVal = next === 'yes' || next === 'no' ? (index += 1, next === 'yes') : true
      options.final = arg === '--final' ? boolVal : !boolVal
      continue
    }
    if (arg === '--base') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('--')) throw new Error('Missing value for --base')
      index += 1
      if (/^https?:\/\//.test(value)) options.server = value
      else options.base = value
      continue
    }
    if (arg === '--server') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('--')) throw new Error('Missing value for --server')
      options.server = value
      index += 1
      continue
    }
    if (arg === '--max-routes') {
      const raw = argv[index + 1]
      const parsed = Number(raw)
      if (raw === undefined || !Number.isInteger(parsed) || parsed < 1) {
        throw new Error('--max-routes must be a positive integer')
      }
      options.maxRoutes = parsed
      index += 1
      continue
    }
    if (passthroughWithValue.has(arg)) {
      const value = argv[index + 1]
      if (value === undefined) throw new Error(`Missing value for ${arg}`)
      options.rest.push(arg, value)
      index += 1
      continue
    }
    if (arg.startsWith('--')) {
      throw new Error(`Unknown flag: ${arg}`)
    }
    options.files.push(normalizeRepoPath(arg))
  }
  return options
}

/** Whether a changed file is outside the web runtime display surface and can be skipped immediately. */
export function isRelevantWebFile(rawFile, { uiOnly = false } = {}) {
  const file = normalizeRepoPath(rawFile)
  if (file.startsWith('docs/screens/') && file.endsWith('.yaml')) return true
  if (!file.startsWith('apps/web/')) return false
  if (file.endsWith('.md') || file.endsWith('.d.ts')) return false
  if (/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file)) return false
  if (file.startsWith('apps/web/tests/') || file.startsWith('apps/web/e2e/')) return false
  if (file.startsWith('apps/web/src/app/dev/')) return false
  if (file === 'apps/web/src/app/routeTree.gen.ts') return false
  if (uiOnly) {
    if (/^apps\/web\/src\/features\/[^/]+\/(?:domain|data)\//.test(file)) return false
    if (file.startsWith('apps/web/src/infrastructure/')) return false
  }
  if (file === 'apps/web/index.html') return true
  return file.startsWith('apps/web/src/')
}

/** Returns a human-readable reason when a file touches a shared foundation layer that triggers the Blast-Radius Fuse. */
export function foundationTriggerOf(rawFile) {
  const file = normalizeRepoPath(rawFile)
  if (FOUNDATION_EXACT.has(file)) return file
  if (file.startsWith('docs/screens/') && file.endsWith('.yaml')) return file
  for (const prefix of FOUNDATION_PREFIXES) {
    if (file.startsWith(prefix)) return file
  }
  return null
}

function routeOfLine(line) {
  return line.split(/\s+/)[0]
}

function matchesTargetRoute(line, targetRoute) {
  const lineRoute = routeOfLine(line)
  return lineRoute === targetRoute || (!targetRoute.includes('?') && lineRoute.split('?')[0] === targetRoute)
}

/** Selects matching verify-screen lines for an ordered set of target routes, keeping canonical line order and deduplicating. */
export function selectLinesForRoutes(linesText, targetRoutes) {
  const lines = linesText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
  return lines.filter((line) => targetRoutes.some((route) => matchesTargetRoute(line, route)))
}

/** Climbs `parent` pointers (or descends from a root layout screen) to resolve route-bearing screen IDs. */
function resolveRouteScreenIds(screenId, byId, childrenByParent) {
  const resolved = new Set()
  const seenUp = new Set()
  let current = byId.get(screenId)
  while (current !== undefined && !seenUp.has(current.id)) {
    seenUp.add(current.id)
    if (current.route) {
      resolved.add(current.id)
      return [...resolved]
    }
    current = current.parent ? byId.get(current.parent) : undefined
  }

  const queue = [screenId]
  const seenDown = new Set()
  while (queue.length > 0) {
    const id = queue.shift()
    if (seenDown.has(id)) continue
    seenDown.add(id)
    const node = byId.get(id)
    if (node?.route) {
      resolved.add(node.id)
      continue
    }
    for (const childId of childrenByParent.get(id) ?? []) queue.push(childId)
  }
  return [...resolved]
}

/** Builds a map `targetFile -> Set<importerFile>` within `apps/web/src/features/<feature>/` so child UI helpers map to their owning views. */
export function buildFeatureReverseImports(featureName, root = ROOT) {
  const featureDir = join(root, 'apps/web/src/features', featureName)
  const reverse = new Map()
  if (!existsSync(featureDir)) return reverse

  const files = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(?:ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        files.push(normalizeRepoPath(full.slice(root.length + 1)))
      }
    }
  }
  walk(featureDir)
  const fileSet = new Set(files)

  for (const importer of files) {
    let source = ''
    try {
      source = readFileSync(join(root, importer), 'utf8')
    } catch {
      continue
    }
    for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)) {
      const spec = match[1]
      let base = null
      if (spec.startsWith('.')) base = posix.normalize(posix.join(posix.dirname(importer), spec))
      else if (spec.startsWith(`@/features/${featureName}/`)) base = `apps/web/src/${spec.slice(2)}`
      if (base === null) continue
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
        if (fileSet.has(candidate)) {
          if (!reverse.has(candidate)) reverse.set(candidate, new Set())
          reverse.get(candidate).add(importer)
          break
        }
      }
    }
  }
  return reverse
}

function transitiveFeatureFiles(startFile, reverseMap) {
  const visited = new Set([startFile])
  const queue = [startFile]
  while (queue.length > 0) {
    const current = queue.shift()
    for (const importer of reverseMap.get(current) ?? []) {
      if (!visited.has(importer)) {
        visited.add(importer)
        queue.push(importer)
      }
    }
  }
  return visited
}

/**
 * Pure planner: maps changed files to screens, routes, blast-radius fuse status, and exact verify-screen lines.
 */
export function planAffectedRoutes({
  changedFiles,
  screens,
  routeEntries,
  baseLinesText,
  fullLinesText,
  maxRoutes = DEFAULT_MAX_ROUTES,
  uiOnly = false,
  final = false,
  featureImporters = () => new Map(),
}) {
  const relevantFiles = [...new Set(changedFiles.map(normalizeRepoPath))].filter((file) =>
    isRelevantWebFile(file, { uiOnly }),
  )

  if (relevantFiles.length === 0) {
    return {
      relevantFiles: [],
      matchedScreens: [],
      routes: [],
      lines: [],
      fuseTriggered: false,
      fuseReason: '',
    }
  }

  for (const file of relevantFiles) {
    const trigger = foundationTriggerOf(file)
    if (trigger !== null) {
      const linesSource = final ? fullLinesText : baseLinesText
      return {
        relevantFiles,
        matchedScreens: [],
        routes: [...GOLDEN_ANCHOR_ROUTES],
        lines: selectLinesForRoutes(linesSource, GOLDEN_ANCHOR_ROUTES),
        fuseTriggered: true,
        fuseReason: `foundation layer touched (${trigger})`,
      }
    }
  }

  const byId = new Map(screens.map((screen) => [screen.id, screen]))
  const childrenByParent = new Map()
  const directByFile = new Map()
  const screensByFeature = new Map()

  for (const screen of screens) {
    if (screen.parent) {
      if (!childrenByParent.has(screen.parent)) childrenByParent.set(screen.parent, [])
      childrenByParent.get(screen.parent).push(screen.id)
    }
    const ownedFiles = [...(screen.route_files ?? []), ...(screen.impl ?? [])].map(normalizeRepoPath)
    for (const owned of ownedFiles) {
      if (!directByFile.has(owned)) directByFile.set(owned, new Set())
      directByFile.get(owned).add(screen.id)
      const feat = /^apps\/web\/src\/features\/([^/]+)\//.exec(owned)?.[1]
      if (feat !== undefined) {
        if (!screensByFeature.has(feat)) screensByFeature.set(feat, new Set())
        screensByFeature.get(feat).add(screen.id)
      }
    }
  }

  const reverseCache = new Map()
  const getReverse = (feat) => {
    if (!reverseCache.has(feat)) reverseCache.set(feat, featureImporters(feat))
    return reverseCache.get(feat)
  }

  const rawScreenIds = new Set()
  for (const file of relevantFiles) {
    const direct = directByFile.get(file)
    const feat = /^apps\/web\/src\/features\/([^/]+)\//.exec(file)?.[1]

    if (feat !== undefined) {
      const reachable = transitiveFeatureFiles(file, getReverse(feat))
      const viaImporters = new Set()
      for (const candidate of reachable) {
        for (const id of directByFile.get(candidate) ?? []) viaImporters.add(id)
      }
      if (viaImporters.size > 0) {
        for (const id of viaImporters) rawScreenIds.add(id)
        continue
      }
      const fallback = screensByFeature.get(feat)
      if (fallback !== undefined && fallback.size > 0) {
        for (const id of fallback) rawScreenIds.add(id)
        continue
      }
    }

    if (direct !== undefined && direct.size > 0) {
      for (const id of direct) rawScreenIds.add(id)
      continue
    }

    if (SHARED_RUNTIME_PREFIXES.some((prefix) => file.startsWith(prefix)) || file === 'apps/web/src/main.tsx' || file === 'apps/web/src/app/router.ts') {
      const linesSource = final ? fullLinesText : baseLinesText
      return {
        relevantFiles,
        matchedScreens: [],
        routes: [...GOLDEN_ANCHOR_ROUTES],
        lines: selectLinesForRoutes(linesSource, GOLDEN_ANCHOR_ROUTES),
        fuseTriggered: true,
        fuseReason: `shared runtime file touched (${file})`,
      }
    }
  }

  const routeScreenIds = new Set()
  for (const id of rawScreenIds) {
    for (const routeId of resolveRouteScreenIds(id, byId, childrenByParent)) {
      routeScreenIds.add(routeId)
    }
  }

  const pathsByScreen = new Map()
  for (const entry of routeEntries) {
    if (!pathsByScreen.has(entry.screen)) pathsByScreen.set(entry.screen, [])
    pathsByScreen.get(entry.screen).push(entry.path)
  }

  const matchedRoutes = []
  const seenRoutes = new Set()
  for (const entry of routeEntries) {
    if (!routeScreenIds.has(entry.screen)) continue
    if (!seenRoutes.has(entry.path)) {
      seenRoutes.add(entry.path)
      matchedRoutes.push(entry.path)
    }
  }

  const matchedScreens = [...routeScreenIds].sort()
  const linesSource = final ? fullLinesText : baseLinesText

  if (matchedRoutes.length > maxRoutes) {
    return {
      relevantFiles,
      matchedScreens,
      routes: [...GOLDEN_ANCHOR_ROUTES],
      lines: selectLinesForRoutes(linesSource, GOLDEN_ANCHOR_ROUTES),
      fuseTriggered: true,
      fuseReason: `${matchedRoutes.length} affected routes exceed --max-routes ${maxRoutes}`,
    }
  }

  return {
    relevantFiles,
    matchedScreens,
    routes: matchedRoutes,
    lines: selectLinesForRoutes(linesSource, matchedRoutes),
    fuseTriggered: false,
    fuseReason: '',
  }
}

/** Loads screens.yaml + canonical ui_inventory routes (base and full with state recipes) in one Python invocation. */
export function loadInventoryData(root = ROOT) {
  const pyCode = [
    'import json, sys',
    'from pathlib import Path',
    'from ui_inventory.model import load',
    'from ui_inventory.routes import entries, format_lines, load_samples',
    'from ui_inventory.recipes import audit, recipe_lines',
    "sys.stdout.reconfigure(encoding='utf-8')",
    'root = Path(sys.argv[1]).resolve()',
    'inv = load(root)',
    'samples = load_samples(root)',
    "rts = entries(inv, samples, site='all')",
    'rec = audit(inv, samples, rts)',
    'base_text = format_lines(rts)',
    "extra = recipe_lines(rec, 'all')",
    "full_text = base_text + f'# state recipes: {len(extra)}\\n' + ''.join(f'{line}\\n' for line in extra)",
    'screens = [',
    "  {'id': s.get('id'), 'route': s.get('route'), 'parent': s.get('parent'), 'route_files': s.get('route_files') or [], 'impl': s.get('impl') or []}",
    '  for s in inv.screens if isinstance(s, dict) and inv.in_scope(s)',
    ']',
    "route_entries = [{'screen': e.screen, 'key': e.key, 'path': e.path, 'profile': e.profile, 'flags': e.flags} for e in rts.entries]",
    "sys.stdout.write(json.dumps({'screens': screens, 'routeEntries': route_entries, 'baseLinesText': base_text, 'fullLinesText': full_text}, ensure_ascii=False))",
  ].join('\n')

  const spec = commandSpec('python3', ['-c', pyCode, root])
  const result = spawnSync(spec.command, spec.args, {
    cwd: root,
    encoding: 'utf8',
    shell: spec.shell,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, PYTHONPATH: join(root, 'tools/ui-inventory') },
  })
  if (result.error !== undefined) throw new Error(`verify:affected could not start ${spec.command}: ${result.error.message}`)
  if (result.status !== 0) throw new Error(`verify:affected inventory load failed (exit ${result.status}): ${result.stderr}`)
  return JSON.parse(result.stdout)
}

function writeList(text) {
  const file = join(ROOT, LIST_FILE)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}

async function serve(log) {
  const served = readCheckServe(ROOT)
  if (served !== null) {
    log(`verify:affected: measuring the check:serve preview on port ${served.port}`)
    return { base: `http://localhost:${served.port}`, stop: async () => {} }
  }
  const build = ensureE2eBuild({ root: ROOT })
  log(`verify:affected: e2e build ${build.reused ? 'reused' : `built in ${(build.buildMs / 1000).toFixed(1)} s`} (${build.reason})`)
  return startPreview(APP_DIR, E2E_OUT_DIR)
}

function measure(args) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(ROOT, 'scripts/verify-screen.mjs'), ...args], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk
      process.stdout.write(chunk)
    })
    child.once('error', fail)
    child.once('close', (code) => done({ code: code ?? 1, output }))
  })
}

export async function main(
  argv,
  deps = {
    findBase,
    changedSince,
    loadInventoryData,
    featureImporters: (feat) => buildFeatureReverseImports(feat, ROOT),
    writeList,
    serve,
    measure,
    log: console.log,
  },
) {
  const started = Date.now()
  const options = parseAffectedArgs(argv)

  let changedFiles = options.files
  if (changedFiles.length === 0) {
    const found = deps.findBase(options.base)
    if (found === null) {
      console.error('verify:affected: no base branch to compare with; pass files explicitly or --base <ref>')
      return 2
    }
    changedFiles = deps.changedSince(found.mergeBase)
    deps.log(`verify:affected: base ${found.base} (${changedFiles.length} changed file(s))`)
  }

  const relevantProbe = changedFiles.filter((file) => isRelevantWebFile(file, { uiOnly: options.uiOnly }))
  if (relevantProbe.length === 0) {
    deps.log(`verify:affected: no web display files affected (${((Date.now() - started) / 1000).toFixed(2)} s).`)
    return 0
  }

  const inventory = deps.loadInventoryData()
  const plan = planAffectedRoutes({
    changedFiles,
    ...inventory,
    maxRoutes: options.maxRoutes,
    uiOnly: options.uiOnly,
    final: options.final,
    featureImporters: deps.featureImporters,
  })

  if (plan.lines.length === 0) {
    deps.log(`verify:affected: 0 measurable route lines matched (${((Date.now() - started) / 1000).toFixed(2)} s).`)
    return 0
  }

  if (plan.fuseTriggered) {
    deps.log(`verify:affected: [BLAST-RADIUS FUSE] ${plan.fuseReason} -> capping to ${plan.routes.length} Golden Anchor Screens`)
  } else {
    deps.log(`verify:affected: ${plan.relevantFiles.length} file(s) -> ${plan.matchedScreens.length} screen(s) -> ${plan.routes.length} route(s) (${plan.lines.length} line(s))`)
  }

  if (options.list) {
    deps.log(`Files (${plan.relevantFiles.length}):`)
    for (const file of plan.relevantFiles) deps.log(`  ${file}`)
    if (plan.matchedScreens.length > 0) {
      deps.log(`Screens (${plan.matchedScreens.length}): ${plan.matchedScreens.join(', ')}`)
    }
    deps.log(`Blast-Radius Fuse: ${plan.fuseTriggered ? `ACTIVE (${plan.fuseReason})` : `inactive (<= ${options.maxRoutes} routes)`}`)
    deps.log(`Preset: ${options.final ? '--final yes' : '--loop yes'}`)
    deps.log(`Route lines (${plan.lines.length}):`)
    for (const line of plan.lines) deps.log(`  ${line}`)
    return 0
  }

  const file = deps.writeList(`${plan.lines.join('\n')}\n`)
  const presetFlags = options.final ? ['--final', 'yes'] : ['--loop', 'yes']
  const server = options.server !== undefined ? null : await deps.serve(deps.log)
  const measureStarted = Date.now()
  try {
    const baseArgs = options.server !== undefined ? ['--base', options.server] : server === null ? [] : ['--base', server.base]
    const result = await deps.measure(['--routes-file', file, ...presetFlags, ...options.rest, ...baseArgs])
    const verdict = siteVerdict({ ...result, planned: plan.lines.length })
    deps.log(
      `verify:affected: ${verdict.reason} in ${((Date.now() - measureStarted) / 1000).toFixed(1)} s (total ${((Date.now() - started) / 1000).toFixed(1)} s)`,
    )
    return verdict.code
  } finally {
    await server?.stop()
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error instanceof Error ? error.message : error)
      process.exit(2)
    },
  )
}
