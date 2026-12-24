import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { BUILD_PACKAGES, computeFingerprint, E2E_BUILD_ARGS, ensureE2eBuild, OUT_DIR, staleReason } from './e2e-build.mjs'

let root
const write = (file, text) => {
  mkdirSync(join(root, file, '..'), { recursive: true })
  writeFileSync(join(root, file), text)
}
const ENV = { VITE_A: '1', NODE_ENV: 'production' }

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'e2e-build-'))
  write('package.json', '{}')
  write('pnpm-lock.yaml', 'lock')
  write('apps/web/package.json', '{}')
  write('apps/web/index.html', '<html></html>')
  write('apps/web/vite.config.ts', 'config')
  write('apps/web/.env.local', 'VITE_X=1')
  write('apps/web/src/main.tsx', 'main')
  write('apps/web/src/app/routeTree.gen.ts', 'generated v1')
  write('apps/web/public/robots.txt', 'robots')
  write('packages/ebook/src/kit.tsx', 'kit')
  for (const name of BUILD_PACKAGES) write(`apps/web/node_modules/${name}/package.json`, JSON.stringify({ version: '1.0.0' }))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const fingerprint = (env = ENV) => computeFingerprint({ root, env })
/** A fake build: writes the output the way vite would, and counts its runs. */
function fakeBuild(counter) {
  return () => {
    counter.runs += 1
    write(`apps/web/${OUT_DIR}/index.html`, `built ${counter.runs}`)
    write(`apps/web/${OUT_DIR}/assets/app.js`, 'js')
  }
}

describe('computeFingerprint', () => {
  it('is stable for the same inputs', () => assert.equal(fingerprint(), fingerprint()))

  for (const [what, change] of [
    ['a source file', () => write('apps/web/src/main.tsx', 'edited')],
    ['a new source file', () => write('apps/web/src/new.ts', 'new')],
    ['public/', () => write('apps/web/public/robots.txt', 'other')],
    ['the build config', () => write('apps/web/vite.config.ts', 'other config')],
    ['an .env file', () => write('apps/web/.env.local', 'VITE_X=2')],
    ['index.html', () => write('apps/web/index.html', '<html lang="vi"></html>')],
    ['a workspace package the app imports', () => write('packages/ebook/src/kit.tsx', 'edited')],
    ['the lockfile', () => write('pnpm-lock.yaml', 'other lock')],
    ['an installed package version', () => write('apps/web/node_modules/vite/package.json', JSON.stringify({ version: '2.0.0' }))],
  ]) {
    it(`changes with ${what}`, () => {
      const before = fingerprint()
      change()
      assert.notEqual(fingerprint(), before)
    })
  }

  it('changes with a VITE_ variable, NODE_ENV and the Node version, and not with an unrelated variable', () => {
    const before = fingerprint()
    assert.notEqual(fingerprint({ ...ENV, VITE_A: '2' }), before)
    assert.notEqual(fingerprint({ ...ENV, NODE_ENV: 'development' }), before)
    assert.notEqual(computeFingerprint({ root, env: ENV, nodeVersion: `${process.version}-other` }), before)
    assert.equal(fingerprint({ ...ENV, EDITOR: 'vim' }), before)
  })

  it('builds with no Astryx package and reads no themes/ folder any more (M24, ADR 0006)', () => {
    assert.equal(BUILD_PACKAGES.some((name) => name.startsWith('@astryxdesign/')), false)
    const before = fingerprint()
    write('apps/web/themes/studybloom/studybloom.css', 'a stray theme')
    assert.equal(fingerprint(), before)
  })

  it('ignores the generated route tree and the build outputs', () => {
    const before = fingerprint()
    write('apps/web/src/app/routeTree.gen.ts', 'generated v2')
    write(`apps/web/${OUT_DIR}/index.html`, 'output')
    write('apps/web/dist/index.html', 'production output')
    write('apps/web/.tanstack/tmp.ts', 'tmp')
    assert.equal(fingerprint(), before)
  })

  it('is unknown (null) when something the build reads cannot be determined', () => {
    rmSync(join(root, 'apps/web/node_modules/vite'), { recursive: true })
    assert.equal(fingerprint(), null)
    write('apps/web/node_modules/vite/package.json', '{"name":"vite"}')
    assert.equal(fingerprint(), null)
    write('apps/web/node_modules/vite/package.json', 'not json')
    assert.equal(fingerprint(), null)
    write('apps/web/node_modules/vite/package.json', JSON.stringify({ version: '1.0.0' }))
    rmSync(join(root, 'pnpm-lock.yaml'))
    assert.equal(fingerprint(), null)
  })
})

describe('ensureE2eBuild', () => {
  const ensure = (counter, options = {}) => ensureE2eBuild({ root, env: ENV, run: fakeBuild(counter), ...options })

  it('builds the first time and reuses the build while nothing changed', () => {
    const counter = { runs: 0 }
    assert.equal(ensure(counter).reused, false)
    const second = ensure(counter)
    assert.equal(second.reused, true)
    assert.equal(second.buildMs, 0)
    assert.equal(counter.runs, 1)
  })

  it('rebuilds when an input changed, and when forced', () => {
    const counter = { runs: 0 }
    ensure(counter)
    write('apps/web/src/main.tsx', 'edited')
    assert.equal(ensure(counter).reused, false)
    assert.equal(ensure(counter).reused, true)
    assert.equal(ensure(counter, { force: true }).reused, false)
    assert.equal(counter.runs, 3)
  })

  it('rebuilds when a VITE_ variable changed', () => {
    const counter = { runs: 0 }
    ensure(counter)
    assert.equal(ensure(counter, { env: { ...ENV, VITE_A: '2' } }).reused, false)
  })

  it('never reuses when the fingerprint is unknown, and writes no record', () => {
    const counter = { runs: 0 }
    rmSync(join(root, 'apps/web/node_modules/vite'), { recursive: true })
    assert.equal(ensure(counter).reused, false)
    assert.equal(ensure(counter).reused, false)
    assert.equal(counter.runs, 2)
  })

  it('does not reuse an output that was edited, or that lost a file', () => {
    const counter = { runs: 0 }
    ensure(counter)
    write(`apps/web/${OUT_DIR}/index.html`, 'tampered')
    assert.equal(staleReason({ root, fingerprint: fingerprint() }), 'index.html is not the built one')
    ensure(counter)
    rmSync(join(root, `apps/web/${OUT_DIR}/assets/app.js`))
    assert.equal(staleReason({ root, fingerprint: fingerprint() }), 'the number of files in the output changed')
  })

  it('does not reuse a build interrupted before its record was written', () => {
    const counter = { runs: 0 }
    ensure(counter)
    assert.throws(() => ensure(counter, { force: true, run: () => { throw new Error('killed') } }), /killed/)
    assert.equal(staleReason({ root, fingerprint: fingerprint() }), 'no record of a finished build')
  })

  it('writes no record when the build itself changed an input', () => {
    const counter = { runs: 0 }
    ensureE2eBuild({ root, env: ENV, run: () => { fakeBuild(counter)(); write('apps/web/src/main.tsx', 'changed by the build') } })
    assert.equal(staleReason({ root, fingerprint: fingerprint() }), 'no record of a finished build')
  })

  it('keeps the record next to the output, in the e2e folder only', () => {
    const counter = { runs: 0 }
    ensure(counter)
    assert.match(readFileSync(join(root, `apps/web/${OUT_DIR}/.e2e-build.json`), 'utf8'), /"fingerprint"/)
  })
})

// M24 (24.1t): the e2e build writes to dist-e2e and prints warnings only.
it('builds into dist-e2e and prints warnings only', () => {
  assert.deepEqual(E2E_BUILD_ARGS, ['exec', 'vite', 'build', '--outDir', OUT_DIR, '--emptyOutDir', '--logLevel', 'warn'])
})
