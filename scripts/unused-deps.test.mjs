import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { applyAllowList, findUnused, packageOf, specifiersOf, usedPackages } from './unused-deps.mjs'

const SCRIPT = fileURLToPath(new URL('./unused-deps.mjs', import.meta.url))

test('packageOf keeps the package part of a specifier and drops local, alias, built-in and virtual ones', () => {
  assert.equal(packageOf('react'), 'react')
  assert.equal(packageOf('react-dom/client'), 'react-dom')
  assert.equal(packageOf('@lexical/react/LexicalComposer'), '@lexical/react')
  assert.equal(packageOf('@fontsource/be-vietnam-pro/400.css'), '@fontsource/be-vietnam-pro')
  for (const local of ['./a', '../b', '/abs', '@/shared/ui', 'node:fs', 'virtual:pwa-register/react', '~icons/x', 'https://cdn.example/x.js']) {
    assert.equal(packageOf(local), null, local)
  }
})

test('specifiersOf finds every way a file names a package: import, export from, import(), require, vi.mock, CSS @import/@plugin, reference types', () => {
  const source = [
    "import a from 'p-default'",
    "import type { B } from \"p-type\"",
    "import 'p-side'",
    "export { c } from 'p-reexport'",
    "export * from 'p-star'",
    "const d = await import('p-dynamic')",
    "const e = require('p-require')",
    "vi.mock('p-mock', () => ({}))",
    "const f = await vi.importActual<typeof import('p-actual-type')>('p-actual')",
    '/// <reference types="p-reference" />',
  ].join('\n')
  assert.deepEqual(specifiersOf('apps/web/src/a.ts', source).sort(), [
    'p-actual',
    'p-actual-type',
    'p-default',
    'p-dynamic',
    'p-mock',
    'p-reexport',
    'p-reference',
    'p-require',
    'p-side',
    'p-star',
    'p-type',
  ])
  const css = ['@import "tailwindcss";', "@import 'tw-animate-css';", '@plugin "p-plugin";', '@import url("p-url");', '.x { color: red }'].join('\n')
  assert.deepEqual(specifiersOf('apps/web/src/index.css', css).sort(), ['p-plugin', 'p-url', 'tailwindcss', 'tw-animate-css'])
})

test('specifiersOf reads "types" of a tsconfig as packages and as @types packages', () => {
  const tsconfig = '{ "compilerOptions": { "types": ["node", "vite/client", "@scope/x"] } }'
  assert.deepEqual(specifiersOf('apps/web/tsconfig.node.json', tsconfig).sort(), ['@scope/x', '@types/node', '@types/scope__x', '@types/vite', 'node', 'vite/client'])
})

test('a package name written only in plain text or a string that is not a specifier is no use', () => {
  const source = ["const name = 'konva'", 'const note = "from shiki"', "fetch('roughjs')"].join('\n')
  assert.deepEqual(specifiersOf('apps/web/src/a.ts', source), [])
})

test('usedPackages counts @types/x as used when x is used, scoped ones by the a__b spelling', () => {
  const files = new Map([['apps/web/src/a.ts', "import Papa from 'papaparse'\nimport { x } from '@scope/lib'"]])
  const used = usedPackages(files)
  assert.ok(used.has('papaparse'))
  assert.ok(used.has('@types/papaparse'))
  assert.ok(used.has('@types/scope__lib'))
  assert.ok(!used.has('@types/react'))
})

test('findUnused lists dependencies and devDependencies nobody names, sorted', () => {
  const manifest = { dependencies: { react: '1', konva: '1' }, devDependencies: { vitest: '1', shiki: '1', '@types/react': '1' } }
  const used = new Set(['react', 'vitest', '@types/react'])
  assert.deepEqual(findUnused(manifest, used), ['konva', 'shiki'])
})

test('applyAllowList splits unused by the allow list and reports entries without reason or no longer needed', () => {
  const allow = [
    { name: 'jsdom', reason: 'Vitest environment' },
    { name: 'oxlint', reason: '' },
    { name: 'gone', reason: 'no longer in package.json' },
    { name: 'react', reason: 'imported anyway' },
  ]
  const manifest = { dependencies: { react: '1', konva: '1' }, devDependencies: { jsdom: '1', oxlint: '1' } }
  const result = applyAllowList(['jsdom', 'konva', 'oxlint'], allow, manifest)
  assert.deepEqual(result.fresh, ['konva'])
  assert.deepEqual(result.allowed, ['jsdom', 'oxlint'])
  assert.deepEqual(result.unreasoned.map((entry) => entry.name), ['oxlint'])
  assert.deepEqual(result.stale.map((entry) => entry.name), ['gone', 'react'])
})

function fixture(extraDependency) {
  const root = mkdtempSync(join(tmpdir(), 'unused-deps-'))
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const dependencies = { react: '1', tailwindcss: '1', ...(extraDependency === undefined ? {} : { [extraDependency]: '1' }) }
  write('apps/web/package.json', JSON.stringify({ dependencies, devDependencies: { jsdom: '1', '@types/react': '1' } }))
  write('apps/web/src/main.tsx', "import { createRoot } from 'react-dom/client'\nimport React from 'react'")
  write('apps/web/src/index.css', '@import "tailwindcss";')
  write('scripts/unused-deps-allow.mjs', "export const ALLOW = [{ name: 'jsdom', reason: 'Vitest environment in vite.config.ts' }]")
  return root
}

test('the CLI with --check exits 0 on a clean tree and 1 with the list when a package nobody uses is added', () => {
  const clean = fixture()
  const dirty = fixture('fake-unused-package')
  try {
    const ok = spawnSync(process.execPath, [SCRIPT, '--check', '--root', clean], { encoding: 'utf8' })
    assert.equal(ok.status, 0, ok.stdout + ok.stderr)
    const bad = spawnSync(process.execPath, [SCRIPT, '--check', '--root', dirty], { encoding: 'utf8' })
    assert.equal(bad.status, 1, bad.stdout + bad.stderr)
    assert.match(bad.stdout, /fake-unused-package/)
  } finally {
    rmSync(clean, { recursive: true, force: true })
    rmSync(dirty, { recursive: true, force: true })
  }
})
