/**
 * How to start a command found on PATH (`pnpm`, `python3`) from node:child_process on every platform. Defect 2026-12-12-gate-spawn-fails-on-windows.
 *
 * On Windows, `pnpm` on PATH is `pnpm.cmd`: spawn without a shell does not try `.cmd` (ENOENT), and Node refuses to spawn a `.cmd` or `.bat`
 * without a shell (EINVAL, since the fix for CVE-2024-27980). Under `pnpm <script>`, `npm_execpath` names pnpm's own entry (`pnpm.exe`, or a
 * `pnpm.cjs` run by node): that one starts with no shell, so no quoting and no 8191-character limit of cmd.exe. Otherwise (`node scripts/x.mjs`
 * run by hand) the command goes through the shell as one command line with its arguments quoted: an argument array with `shell: true` is only
 * joined with spaces (DEP0190). `python3` is `python` on Windows (python.org and Store installs ship `python.exe`; `python3.exe` is often only
 * the Store stub), an .exe that needs no shell.
 */
import { spawnSync } from 'node:child_process'
import { basename } from 'node:path'

/** Characters cmd.exe passes through unquoted. */
const PLAIN = /^[A-Za-z0-9_@+=:,./\\-]+$/

/** Commands that are real executables on Windows too: spawned as they are (as is any path to an .exe, such as process.execPath). */
const NATIVE = new Set(['node', 'git'])
const EXE = /\.(exe|com)$/i

/** One argument for a cmd.exe command line: bare when it holds no space or shell character, else in double quotes. */
export function quoteForCmd(arg) {
  if (PLAIN.test(arg)) return arg
  return `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`
}

/** pnpm's own entry from `npm_execpath`, as { command, prefix } to spawn without a shell; null when it is not pnpm's. */
export function pnpmEntry(execPath, nodePath = process.execPath) {
  if (typeof execPath !== 'string' || execPath === '') return null
  const name = basename(execPath.replaceAll('\\', '/')).toLowerCase()
  if (name === 'pnpm.exe') return { command: execPath, prefix: [] }
  if (/^pnpm\.(c|m)?js$/.test(name)) return { command: nodePath, prefix: [execPath] }
  return null
}

/** { command, args, shell } to hand to spawn/spawnSync for `command args` on `platform`. */
export function commandSpec(command, args, { platform = process.platform, env = process.env, nodePath = process.execPath } = {}) {
  if (platform !== 'win32' || NATIVE.has(command) || EXE.test(command)) return { command, args, shell: false }
  if (command === 'python3') return { command: 'python', args, shell: false }
  const own = command === 'pnpm' ? pnpmEntry(env.npm_execpath, nodePath) : null
  if (own !== null) return { command: own.command, args: [...own.prefix, ...args], shell: false }
  return { command: [command, ...args].map(quoteForCmd).join(' '), args: [], shell: true }
}

/**
 * Options for a server that must be stopped with all its children (`pnpm exec vite preview` wraps the real server). POSIX: a process group of its
 * own, ended by killTree. Windows has no process groups to signal, and `detached` there opens a console window: killTree ends the tree with taskkill.
 */
export function treeSpawnOptions(platform = process.platform) {
  return platform === 'win32' ? { detached: false, windowsHide: true } : { detached: true }
}

/** Ends a process started with treeSpawnOptions and every process under it. Never throws (the tree may be gone already). */
export function killTree(pid, platform = process.platform) {
  if (pid === undefined) return
  if (platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    return
  }
  try { process.kill(-pid, 'SIGTERM') } catch { /* already gone */ }
}
