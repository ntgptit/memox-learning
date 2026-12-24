#!/usr/bin/env node
// The e2e build (VITE_E2E=1: it keeps the dev routes and the e2e hooks) for the dev gallery check and other browser scripts, reused while it is still valid:
//   node scripts/e2e-build.mjs [--force yes]        prints `reused` or `built`, the fingerprint and the seconds the build took
// It writes to apps/web/dist-e2e, never to dist, so a production `pnpm build` (the gate, Vercel) and this build do not wipe each other.
//
// A build is reused only when ALL of these hold; any doubt rebuilds (a stale build that passes a check is worse than a slow check):
//   1. the fingerprint of what the build reads equals the one stored beside the output: the app source (src/, minus the generated route tree, which the
//      build rewrites from src/routes), public/, index.html, vite.config.ts, the package and tsconfig files, every .env* file, the workspace and lock
//      files; every file of the workspace packages (packages/), which the app imports as source; the environment the build reads (every VITE_* variable, NODE_ENV, VERCEL_GIT_COMMIT_SHA, the Node version); and the installed version of each
//      package the build is made with. A file or version that cannot be read makes the fingerprint unknown, and an unknown fingerprint never matches.
//   2. the record exists. It is written only after a build finished, and deleted before the next one starts, so an interrupted build has none.
//   3. index.html and the number of files in the output are what the record says (a partly deleted or edited output does not pass).
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { commandSpec } from './spawn-command.mjs'

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const OUT_DIR = 'dist-e2e'
const RECORD = '.e2e-build.json'
/** Packages the build is made with: their installed versions are part of the fingerprint (the lockfile says what should be installed, not what is). */
export const BUILD_PACKAGES = ['vite', '@vitejs/plugin-react', '@tanstack/router-plugin', 'vite-plugin-pwa', '@tailwindcss/vite']
/** Environment variables besides VITE_* that the build reads (vite.config.ts: __APP_VERSION__). */
const ENV_KEYS = ['NODE_ENV', 'VERCEL_GIT_COMMIT_SHA']
const SKIP_DIRS = new Set(['node_modules', '.tanstack', 'dist', OUT_DIR, '.git'])
/** Generated from src/routes by the router plugin on every build: an output of the build, not an input. */
const GENERATED = new Set(['src/app/routeTree.gen.ts'])

const sha = (data) => createHash('sha256').update(data).digest('hex')

function walk(dir, base, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name), base, out)
    } else if (entry.isFile()) {
      const rel = relative(base, join(dir, entry.name)).split(sep).join('/')
      if (!GENERATED.has(rel)) out.push(rel)
    }
  }
}

/** The fingerprint of everything the e2e build reads, or null when something it reads cannot be determined. */
export function computeFingerprint({ root = DEFAULT_ROOT, env = process.env, nodeVersion = process.version } = {}) {
  try {
    const web = join(root, 'apps/web')
    const files = []
    for (const dir of ['src', 'public']) if (existsSync(join(web, dir))) walk(join(web, dir), web, files)
    for (const name of readdirSync(web)) if (/^(\.env.*|index\.html|vite\.config\.[cm]?[jt]s|package\.json|tsconfig.*\.json)$/.test(name) && statSync(join(web, name)).isFile()) files.push(name)
    const packageFiles = []
    if (existsSync(join(root, 'packages'))) walk(join(root, 'packages'), root, packageFiles)
    const rootFiles = ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', '.npmrc'].filter((name) => existsSync(join(root, name)))
    for (const required of ['package.json', 'pnpm-lock.yaml']) if (!rootFiles.includes(required)) return null
    if (!files.includes('index.html') || !files.includes('package.json') || !files.some((file) => file.startsWith('src/'))) return null
    const hash = createHash('sha256')
    for (const file of files.sort()) hash.update(`file ${file} ${sha(readFileSync(join(web, file)))}\n`)
    for (const file of rootFiles.concat(packageFiles.sort())) hash.update(`root ${file} ${sha(readFileSync(join(root, file)))}\n`)
    for (const key of Object.keys(env).filter((name) => name.startsWith('VITE_')).concat(ENV_KEYS).sort()) hash.update(`env ${key}=${env[key] ?? ''}\n`)
    hash.update(`node ${nodeVersion}\n`)
    for (const name of BUILD_PACKAGES) {
      const manifest = join(web, 'node_modules', name, 'package.json')
      if (!existsSync(manifest)) return null
      const { version } = JSON.parse(readFileSync(manifest, 'utf8'))
      if (typeof version !== 'string') return null
      hash.update(`pkg ${name}@${version}\n`)
    }
    return hash.digest('hex')
  } catch {
    return null
  }
}

function listOutput(dir) {
  const out = []
  walk(dir, dir, out)
  return out.filter((file) => file !== RECORD)
}

/** Why the build in apps/web/dist-e2e cannot be reused, or null when it still is what the fingerprint says. */
export function staleReason({ root = DEFAULT_ROOT, fingerprint }) {
  if (fingerprint === null) return 'the fingerprint of the inputs is unknown'
  const outDir = join(root, 'apps/web', OUT_DIR)
  const recordFile = join(outDir, RECORD)
  if (!existsSync(recordFile)) return 'no record of a finished build'
  let record
  try { record = JSON.parse(readFileSync(recordFile, 'utf8')) } catch { return 'the record cannot be read' }
  if (record.fingerprint !== fingerprint) return 'the inputs changed since the build'
  if (!existsSync(join(outDir, 'index.html'))) return 'the output has no index.html'
  if (sha(readFileSync(join(outDir, 'index.html'))) !== record.indexHtml) return 'index.html is not the built one'
  if (listOutput(outDir).length !== record.files) return 'the number of files in the output changed'
  return null
}

/** Reuses the e2e build when valid, otherwise builds it. Returns { reused, reason, buildMs, fingerprint, outDir }. */
export function ensureE2eBuild({ root = DEFAULT_ROOT, force = false, env = process.env, run = defaultBuild } = {}) {
  const fingerprint = computeFingerprint({ root, env })
  const reason = force ? 'forced' : staleReason({ root, fingerprint })
  const outDir = join(root, 'apps/web', OUT_DIR)
  if (reason === null) return { reused: true, reason: 'the inputs are unchanged', buildMs: 0, fingerprint, outDir }
  rmSync(join(outDir, RECORD), { force: true })
  const started = Date.now()
  run({ root, env })
  const buildMs = Date.now() - started
  // Computed again after the build: if the build changed an input (it must not), the record would not match the next run, so nothing is reused.
  const after = computeFingerprint({ root, env })
  if (fingerprint !== null && after === fingerprint) {
    writeFileSync(join(outDir, RECORD), JSON.stringify({ fingerprint, indexHtml: sha(readFileSync(join(outDir, 'index.html'))), files: listOutput(outDir).length, builtAt: new Date().toISOString() }))
  }
  return { reused: false, reason, buildMs, fingerprint, outDir }
}

/** Arguments of `pnpm` for the e2e build: warnings only, the list of built files is noise in a check's log. */
export const E2E_BUILD_ARGS = ['exec', 'vite', 'build', '--outDir', OUT_DIR, '--emptyOutDir', '--logLevel', 'warn']

function defaultBuild({ root, env }) {
  const spec = commandSpec('pnpm', E2E_BUILD_ARGS)
  const result = spawnSync(spec.command, spec.args, { cwd: join(root, 'apps/web'), env: { ...env, VITE_E2E: '1' }, stdio: 'inherit', shell: spec.shell })
  if (result.status !== 0) throw new Error(`the e2e build failed (exit ${result.status})`)
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const force = process.argv[2] === '--force' && process.argv[3] === 'yes'
  const result = ensureE2eBuild({ force })
  console.log(`${result.reused ? 'reused' : 'built'}: ${result.reason}; fingerprint ${result.fingerprint?.slice(0, 12) ?? 'unknown'}; build ${(result.buildMs / 1000).toFixed(1)} s`)
}
