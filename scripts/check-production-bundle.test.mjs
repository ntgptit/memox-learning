import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { DEV_MARKERS, findDevCode } from './check-production-bundle.mjs'

const script = join(dirname(fileURLToPath(import.meta.url)), 'check-production-bundle.mjs')
let dist
const write = (file, text) => {
  mkdirSync(join(dist, file, '..'), { recursive: true })
  writeFileSync(join(dist, file), text)
}
const run = (env = {}) => spawnSync('node', [script, dist], { env: { ...process.env, VITE_E2E: '', ...env }, encoding: 'utf8' })

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), 'bundle-'))
  write('index.html', '<html></html>')
  write('assets/index-abc.js', 'console.log("app")')
})
afterEach(() => rmSync(dist, { recursive: true, force: true }))

describe('findDevCode', () => {
  it('finds nothing in a clean production build', () => assert.deepEqual(findDevCode(dist), []))

  it('finds the gallery chunk by its file name', () => {
    write('assets/dev.theme-gallery-Bx12.js', 'x')
    assert.match(findDevCode(dist).join('\n'), /dev\.theme-gallery-Bx12\.js: file name contains "theme-gallery"/)
  })

  for (const marker of DEV_MARKERS) {
    it(`finds "${marker}" inside a script, a stylesheet, the service worker's precache list and a source map`, () => {
      for (const file of ['assets/app.js', 'assets/app.css', 'sw.js', 'assets/app.js.map']) {
        write(file, `...${marker}...`)
        assert.ok(findDevCode(dist).some((line) => line.startsWith(`${file}:`)), file)
        write(file, 'clean')
      }
    })
  }

  it('fails when there is no build to look at, rather than passing', () => {
    assert.throws(() => findDevCode(join(dist, 'missing')), /nothing was checked/)
    const empty = mkdtempSync(join(tmpdir(), 'bundle-empty-'))
    assert.throws(() => findDevCode(empty), /nothing was checked/)
    rmSync(empty, { recursive: true })
    rmSync(join(dist, 'assets'), { recursive: true })
    assert.throws(() => findDevCode(dist), /only 1 file/)
  })
})

describe('the command', () => {
  it('exits 0 on a clean build and 1 on one with development-only code', () => {
    assert.equal(run().status, 0)
    write('assets/dev.theme-gallery-Bx12.js', 'x')
    const result = run()
    assert.equal(result.status, 1)
    assert.match(result.stderr, /routeFileIgnorePattern/)
  })

  it('exits 1 when the folder holds no build', () => {
    rmSync(join(dist, 'index.html'))
    assert.equal(run().status, 1)
  })

  it('is skipped only for the e2e build, which keeps the dev routes on purpose', () => {
    write('assets/dev.theme-gallery-Bx12.js', 'x')
    const result = run({ VITE_E2E: '1' })
    assert.equal(result.status, 0)
    assert.match(result.stdout, /skipped/)
    assert.equal(run({ VITE_E2E: '0' }).status, 1)
  })
})
