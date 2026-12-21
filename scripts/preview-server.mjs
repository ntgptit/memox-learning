// A `vite preview` of a build on a free port, for the check scripts (verify-screen, e2e). The server runs in a process group of its own
// and stop() ends the whole group: `pnpm exec vite preview` is a wrapper around the real server, and ending only the wrapper left the server running
// (orphan previews of theme-gallery-check, seen 2026-12-02).
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'

import { commandSpec, killTree, treeSpawnOptions } from './spawn-command.mjs'

export function freePort() {
  return new Promise((done, fail) => {
    const server = createServer()
    server.once('error', fail)
    server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => done(port)) })
  })
}

/** Starts `command args` (where `{port}` is replaced by a free port) and resolves when http://127.0.0.1:port answers. */
export async function startServer({ command, args, cwd }) {
  const port = await freePort()
  const spec = commandSpec(command, args.map((arg) => arg.replace('{port}', String(port))))
  const child = spawn(spec.command, spec.args, { cwd, stdio: 'ignore', shell: spec.shell, ...treeSpawnOptions() })
  const killGroup = () => killTree(child.pid)
  process.once('exit', killGroup)
  const base = `http://127.0.0.1:${port}`
  const stop = async () => {
    killGroup()
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try { await fetch(base) } catch { return }
      await new Promise((wait) => setTimeout(wait, 100))
    }
  }
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`${command} exited with ${child.exitCode}`)
    try { if ((await fetch(base)).ok) return { base, stop } } catch { /* not listening yet */ }
    await new Promise((wait) => setTimeout(wait, 500))
  }
  await stop()
  throw new Error(`${command} did not answer in 30 s`)
}

/** `vite preview` of `outDir` (relative to apps/web). */
export function startPreview(appDir, outDir) {
  return startServer({ command: 'pnpm', args: ['exec', 'vite', 'preview', '--outDir', outDir, '--port', '{port}', '--strictPort', '--host', '127.0.0.1'], cwd: appDir })
}
