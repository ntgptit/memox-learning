#!/usr/bin/env node
// Dependencies of apps/web nobody uses (M26 step 26.11, audit task 7). A package left in package.json after its last user is gone still costs
// install time, lockfile churn, audit noise and a reason to keep it up to date; the audit of 2026-12-12 found 20 of them.
// What it checks: every name in `dependencies` and `devDependencies` of apps/web/package.json.
// What counts as a use: a specifier naming the package (or a subpath of it) in a source file of apps/web: src, tests, e2e, scripts and the config
// files at its root. A specifier is the string of `import … from`, `import '…'`, `export … from`, `import()`, `require()`, `vi.mock()` and the
// other `vi.*('…')` calls, `/// <reference types>`, a CSS `@import`/`@plugin`/`@reference`, and an entry of `types` in a tsconfig. `@types/x` is
// used when `x` is. A package name in a comment that looks like an import counts too: the check errs on the lenient side, never the strict one.
// It reads source with regular expressions, not a parser; each limit has a test.
// scripts/ at the repo root is not read: Node resolves its imports from the root package, so a web dependency named there is a fixture string.
// Packages used another way (a CLI in a package.json script, a Capacitor platform, a peer another package loads, a Vitest environment) live in
// scripts/unused-deps-allow.mjs (ALLOW), one { name, reason } each; the reason is required.
//   node scripts/unused-deps.mjs            report unused dependencies and allow entries that are no longer needed
//   node scripts/unused-deps.mjs --check    exit 1 when a dependency is unused and not allowed, an allow entry has no reason, or an allow
//                                           entry is no longer needed (the package is gone from package.json, or a source file names it)
//   --root <dir>                            read another checkout (a directory holding apps/web)
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ALLOW_FILE = 'scripts/unused-deps-allow.mjs'
const MANIFEST = 'apps/web/package.json'
const SOURCE = /\.(?:[cm]?[jt]sx?|css)$/
const FOLDERS = ['apps/web/src', 'apps/web/tests', 'apps/web/e2e', 'apps/web/scripts']
const QUOTED = `['"\`]([^'"\`\\s]+)['"\`]`
const CODE_PATTERNS = [
  new RegExp(`\\bfrom\\s*${QUOTED}`, 'g'),
  new RegExp(`(?:^|[;\\s])import\\s*${QUOTED}`, 'gm'),
  new RegExp(`\\bimport\\s*\\(\\s*${QUOTED}`, 'g'),
  new RegExp(`\\brequire(?:\\.resolve)?\\s*\\(\\s*${QUOTED}`, 'g'),
  new RegExp(`\\bvi\\.\\w+\\s*(?:<[^>]*>)?\\s*\\(\\s*${QUOTED}`, 'g'),
  new RegExp(`///\\s*<reference\\s+types\\s*=\\s*${QUOTED}`, 'g'),
]
const CSS_PATTERN = /@(?:import|plugin|reference)\s+(?:url\(\s*)?['"]([^'"]+)['"]/g

/** The package a specifier names ('@a/b/c' → '@a/b', 'a/b' → 'a'), or null for a local, aliased, built-in, virtual or URL specifier. */
export function packageOf(specifier) {
  if (/^(?:\.|\/|@\/|~|[a-z][\w+.-]*:)/.test(specifier)) return null
  const parts = specifier.split('/')
  if (specifier.startsWith('@')) return parts.length >= 2 && parts[1] !== '' ? `${parts[0]}/${parts[1]}` : null
  return parts[0] === '' ? null : parts[0]
}

const typesPackageOf = (name) => `@types/${name.startsWith('@') ? name.slice(1).replace('/', '__') : name}`

/** Every specifier `path` names (see the header for what counts). */
export function specifiersOf(path, source) {
  if (path.endsWith('.json')) return tsconfigTypes(source)
  const patterns = path.endsWith('.css') ? [CSS_PATTERN] : CODE_PATTERNS
  const found = []
  for (const pattern of patterns) for (const match of source.matchAll(pattern)) found.push(match[1])
  return found
}

function tsconfigTypes(source) {
  const list = /"types"\s*:\s*\[([^\]]*)\]/.exec(source)
  if (list === null) return []
  const types = [...list[1].matchAll(/"([^"]+)"/g)].map((match) => match[1])
  return types.flatMap((type) => [type, typesPackageOf(packageOf(type) ?? type)])
}

/** The packages `files` (Map of repo path → source) use, with `@types/x` for every used `x`. */
export function usedPackages(files) {
  const used = new Set()
  for (const [path, source] of files) {
    for (const specifier of specifiersOf(path, source)) {
      const name = packageOf(specifier)
      if (name !== null) used.add(name)
    }
  }
  for (const name of [...used]) if (!name.startsWith('@types/')) used.add(typesPackageOf(name))
  return used
}

/** The names of `dependencies` and `devDependencies` of `manifest` that are not in `used`, sorted. */
export function findUnused(manifest, used) {
  const names = [...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.devDependencies ?? {})]
  return [...new Set(names)].filter((name) => !used.has(name)).sort()
}

/** Splits unused names by the allow list: { fresh, allowed, stale, unreasoned }. An entry is stale when its package is not unused any more. */
export function applyAllowList(unused, allow, manifest) {
  const allowed = new Set(allow.map((entry) => entry.name))
  const unusedSet = new Set(unused)
  const declared = new Set([...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.devDependencies ?? {})])
  return {
    fresh: unused.filter((name) => !allowed.has(name)),
    allowed: unused.filter((name) => allowed.has(name)),
    stale: allow.filter((entry) => !declared.has(entry.name) || !unusedSet.has(entry.name)),
    unreasoned: allow.filter((entry) => typeof entry.reason !== 'string' || entry.reason.trim() === ''),
  }
}

function walk(root, dir, out) {
  const full = join(root, dir)
  if (!existsSync(full)) return
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.') || entry.name === 'dist' || entry.name.startsWith('dist-')) continue
    const path = posix.join(dir, entry.name)
    if (entry.isDirectory()) walk(root, path, out)
    else if (SOURCE.test(entry.name)) out.set(path, readFileSync(join(root, path), 'utf8'))
  }
}

export function readSources(root) {
  const files = new Map()
  for (const folder of FOLDERS) walk(root, folder, files)
  for (const entry of readdirSync(join(root, 'apps/web'), { withFileTypes: true })) {
    if (!entry.isFile()) continue
    if (SOURCE.test(entry.name) || /^tsconfig.*\.json$/.test(entry.name)) files.set(`apps/web/${entry.name}`, readFileSync(join(root, 'apps/web', entry.name), 'utf8'))
  }
  return files
}

async function main(argv) {
  const rootIndex = argv.indexOf('--root')
  const root = rootIndex === -1 ? REPO : resolve(argv[rootIndex + 1])
  const allowPath = join(root, ALLOW_FILE)
  const allow = existsSync(allowPath) ? ((await import(pathToFileURL(allowPath).href)).ALLOW ?? []) : []
  const manifest = JSON.parse(readFileSync(join(root, MANIFEST), 'utf8'))
  const unused = findUnused(manifest, usedPackages(readSources(root)))
  const { fresh, allowed, stale, unreasoned } = applyAllowList(unused, allow, manifest)
  if (fresh.length > 0) {
    console.log(`unused dependencies of ${MANIFEST} (${fresh.length}): no source file of apps/web names them; remove them (pnpm --filter @memox/web remove …), or add them to ${ALLOW_FILE} with the reason they are used another way`)
    console.log(fresh.map((name) => `  ${name}`).join('\n'))
  }
  if (allowed.length > 0) console.log(`allowed (${allowed.length}): used outside an import, kept by ${ALLOW_FILE}`)
  if (stale.length > 0) console.log(`allow entries no longer needed (${stale.length}): the package is gone or a source file names it; remove the entry from ${ALLOW_FILE}\n${stale.map((entry) => `  ${entry.name}`).join('\n')}`)
  if (unreasoned.length > 0) console.log(`allow entries without a reason (${unreasoned.length})\n${unreasoned.map((entry) => `  ${entry.name}`).join('\n')}`)
  if (fresh.length === 0 && stale.length === 0 && unreasoned.length === 0) console.log(`unused dependencies: none outside the allow list (${relative(process.cwd(), root) || '.'})`)
  if (argv.includes('--check') && (fresh.length > 0 || stale.length > 0 || unreasoned.length > 0)) process.exitCode = 1
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
