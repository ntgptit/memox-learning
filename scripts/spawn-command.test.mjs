import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { commandSpec, pnpmEntry, quoteForCmd, treeSpawnOptions } from './spawn-command.mjs'

const NODE = 'C:\\Program Files\\nodejs\\node.exe'

test('off Windows a command is spawned as it is, with no shell', () => {
  for (const platform of ['linux', 'darwin']) {
    assert.deepEqual(commandSpec('pnpm', ['--filter', '@memox/web', 'run', 'lint'], { platform, env: {} }), { command: 'pnpm', args: ['--filter', '@memox/web', 'run', 'lint'], shell: false })
    assert.deepEqual(commandSpec('python3', ['-m', 'unittest'], { platform, env: {} }), { command: 'python3', args: ['-m', 'unittest'], shell: false })
  }
})

// Defect 2026-12-12-gate-spawn-fails-on-windows: spawn('pnpm') without a shell is ENOENT on Windows (pnpm.cmd), spawn('pnpm.cmd') is EINVAL.
test('on Windows, pnpm run by hand goes through the shell as one quoted command line', () => {
  const spec = commandSpec('pnpm', ['--filter', '@memox/web', 'exec', 'vitest', 'run', 'src/a b.test.ts'], { platform: 'win32', env: {} })
  assert.deepEqual(spec, { command: 'pnpm --filter @memox/web exec vitest run "src/a b.test.ts"', args: [], shell: true })
})

test('on Windows under `pnpm <script>`, pnpm starts from npm_execpath with no shell', () => {
  const exe = 'C:\\pnpm\\node_modules\\pnpm\\pnpm.exe'
  assert.deepEqual(commandSpec('pnpm', ['test:db'], { platform: 'win32', env: { npm_execpath: exe }, nodePath: NODE }), { command: exe, args: ['test:db'], shell: false })
  const cjs = 'C:\\pnpm\\bin\\pnpm.cjs'
  assert.deepEqual(commandSpec('pnpm', ['test:db'], { platform: 'win32', env: { npm_execpath: cjs }, nodePath: NODE }), { command: NODE, args: [cjs, 'test:db'], shell: false })
  // npm's execpath is not pnpm: the shell is used.
  assert.equal(commandSpec('pnpm', ['test:db'], { platform: 'win32', env: { npm_execpath: 'C:\\npm\\bin\\npm-cli.js' } }).shell, true)
})

test('on Windows python3 is python, and node or a path to an .exe stays a plain executable', () => {
  assert.deepEqual(commandSpec(NODE, ['-e', 'x'], { platform: 'win32', env: {} }), { command: NODE, args: ['-e', 'x'], shell: false })
  assert.deepEqual(commandSpec('python3', ['-m', 'unittest', 'discover'], { platform: 'win32', env: {} }), { command: 'python', args: ['-m', 'unittest', 'discover'], shell: false })
  assert.deepEqual(commandSpec('node', ['--test', 'scripts/gate.test.mjs'], { platform: 'win32', env: {} }), { command: 'node', args: ['--test', 'scripts/gate.test.mjs'], shell: false })
})

test('cmd.exe quoting keeps plain arguments bare and quotes the rest', () => {
  assert.equal(quoteForCmd('@memox/web'), '@memox/web')
  assert.equal(quoteForCmd('src\\app\\x.test.ts'), 'src\\app\\x.test.ts')
  assert.equal(quoteForCmd('a b'), '"a b"')
  assert.equal(quoteForCmd('a&b'), '"a&b"')
  assert.equal(quoteForCmd('say "hi"'), '"say \\"hi\\""')
  assert.equal(quoteForCmd('dir with space\\'), '"dir with space\\\\"')
})

test('pnpmEntry reads only pnpm entries', () => {
  assert.equal(pnpmEntry(undefined), null)
  assert.equal(pnpmEntry(''), null)
  assert.equal(pnpmEntry('/usr/lib/node_modules/npm/bin/npm-cli.js'), null)
  assert.deepEqual(pnpmEntry('/usr/local/lib/node_modules/pnpm/bin/pnpm.cjs', '/usr/bin/node'), { command: '/usr/bin/node', prefix: ['/usr/local/lib/node_modules/pnpm/bin/pnpm.cjs'] })
})

test('pnpm starts on this machine through commandSpec', () => {
  const spec = commandSpec('pnpm', ['--version'])
  const result = spawnSync(spec.command, spec.args, { shell: spec.shell, encoding: 'utf8' })
  assert.equal(result.error, undefined, result.error?.message)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout.trim(), /^\d+\.\d+\.\d+/)
})

// Defect 2026-12-12-gate-spawn-fails-on-windows: the same Windows traps, across every script. A server stopped with its children goes through
// treeSpawnOptions and killTree (process.kill(-pid) signals a POSIX process group, which Windows has not).
test('no script spawns pnpm directly, signals a process group, tests for its main module with a file:// string, or requires playwright from apps/web', () => {
  const dir = dirname(fileURLToPath(import.meta.url))
  const traps = [
    { pattern: /\bspawn(Sync)?\(\s*'pnpm'/, why: 'spawns pnpm without commandSpec (ENOENT on Windows)' },
    { pattern: /`file:\/\/\$\{process\.argv\[1\]\}`/, why: 'compares import.meta.url with a file:// string (never equal on Windows): use pathToFileURL(process.argv[1]).href' },
    { pattern: /process\.kill\(\s*-/, why: 'signals a process group (nothing to signal on Windows): use killTree of spawn-command.mjs', home: 'spawn-command.mjs' },
    { pattern: /\(\s*'playwright'\s*\)/, why: "requires 'playwright', which pnpm does not hoist into apps/web: use requirePlaywright() of browser-check.mjs", home: 'browser-check.mjs', tests: true },
  ]
  const found = []
  for (const name of readdirSync(dir).filter((file) => file.endsWith('.mjs'))) {
    const text = readFileSync(join(dir, name), 'utf8')
    const isTest = name.endsWith('.test.mjs')
    for (const trap of traps) {
      if (name === trap.home || (isTest && trap.tests !== true) || name === 'spawn-command.test.mjs') continue
      if (trap.pattern.test(text)) found.push(`scripts/${name}: ${trap.why}`)
    }
  }
  assert.deepEqual(found, [])
})

test('a server tree is its own process group on POSIX, and a hidden child on Windows (taskkill /T ends it)', () => {
  assert.deepEqual(treeSpawnOptions('linux'), { detached: true })
  assert.deepEqual(treeSpawnOptions('win32'), { detached: false, windowsHide: true })
})
