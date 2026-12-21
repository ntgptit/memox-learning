#!/usr/bin/env node
// `pnpm check:serve` (M24, WBS 24.1t): keep running in the background for the whole session. It builds the e2e build (VITE_E2E=1) into apps/web/dist-e2e
// in watch mode (a save rebuilds it in about 2.7 s) and serves it with `vite preview` on http://127.0.0.1:4173, the default base of verify-screen and of the
// SP suite. It records itself in .verify-screen/check-serve.json; while that process lives, the checks wait until dist-e2e/index.html is newer than the
// last edited source before they measure (scripts/browser-check.mjs, waitForCheckServe). Never measure on `vite dev`: every context loads ~535 modules.
//   pnpm check:serve [--port 4173]
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { APP_DIR, E2E_OUT_DIR, waitForFreshBuild, writeCheckServe } from './browser-check.mjs'
import { commandSpec, killTree, treeSpawnOptions } from './spawn-command.mjs'

const ROOT = join(APP_DIR, '../..')

/** The watch build and the preview, as { command, args, cwd, env }. */
export function checkServeCommands({ port = 4173, env = process.env } = {}) {
  return [
    { command: 'pnpm', args: ['exec', 'vite', 'build', '--watch', '--outDir', E2E_OUT_DIR, '--emptyOutDir', '--logLevel', 'warn'], cwd: APP_DIR, env: { ...env, VITE_E2E: '1' } },
    { command: 'pnpm', args: ['exec', 'vite', 'preview', '--outDir', E2E_OUT_DIR, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], cwd: APP_DIR, env },
  ]
}

async function main(argv) {
  const portIndex = argv.indexOf('--port')
  const port = portIndex === -1 ? 4173 : Number(argv[portIndex + 1])
  if (!Number.isInteger(port) || port < 1024) throw new Error('--port must be a port number, e.g. --port 4173')
  const [build, preview] = checkServeCommands({ port })
  const children = []
  const start = ({ command, args, cwd, env }) => {
    // A process group of its own: `pnpm exec` wraps the real process, and stopping only the wrapper leaves it running (scripts/preview-server.mjs).
    const spec = commandSpec(command, args)
    const child = spawn(spec.command, spec.args, { cwd, env, stdio: 'inherit', shell: spec.shell, ...treeSpawnOptions() })
    children.push(child)
    return child
  }
  const stop = () => {
    for (const child of children) killTree(child.pid)
    rmSync(join(ROOT, '.verify-screen/check-serve.json'), { force: true })
  }
  process.once('exit', stop)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(0))

  const started = Date.now()
  const builder = start(build)
  builder.once('exit', (code) => { console.error(`check:serve: the watch build stopped (exit ${code})`); process.exit(1) })
  // Its own first build: a dist-e2e left from an earlier run may be newer than the sources and still not be what this run builds.
  await waitForFreshBuild({ notBefore: started, timeoutMs: 180_000 })
  console.log(`check:serve: first build in ${((Date.now() - started) / 1000).toFixed(1)} s`)
  const server = start(preview)
  server.once('exit', (code) => { console.error(`check:serve: the preview stopped (exit ${code}); is port ${port} taken?`); process.exit(1) })
  writeCheckServe(ROOT, { port })
  console.log(`check:serve: http://127.0.0.1:${port} serves ${E2E_OUT_DIR}; every save rebuilds it, and verify-screen and the SP suite wait for that build.`)
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
