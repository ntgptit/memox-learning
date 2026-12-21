import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const web = fileURLToPath(new URL('../apps/web/', import.meta.url))
const source = readFileSync(join(web, 'index.html'), 'utf8')
const hook = fileURLToPath(new URL('./android-viewport.mjs', import.meta.url))

function fixture(t, html = source) {
  const root = mkdtempSync(join(tmpdir(), 'memox viewport '))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const assets = join(root, 'android/app/src/main/assets')
  mkdirSync(join(assets, 'public'), { recursive: true })
  const index = join(assets, 'public/index.html')
  writeFileSync(index, html)
  const configure = (hint) => writeFileSync(join(assets, 'capacitor.config.json'), JSON.stringify({
    plugins: { SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: hint } },
  }))
  configure('contain')
  const run = (platform) => spawnSync(process.execPath, [hook], {
    encoding: 'utf8',
    env: { ...process.env, CAPACITOR_ROOT_DIR: root, CAPACITOR_PLATFORM_NAME: platform },
  })
  return { run, configure, read: () => readFileSync(index, 'utf8') }
}

test('Capacitor copy and sync use the same viewport policy as Android startup', () => {
  const { scripts } = JSON.parse(readFileSync(join(web, 'package.json'), 'utf8'))
  for (const event of ['copy', 'sync']) {
    assert.equal(scripts[`capacitor:${event}:after`], 'node ../../scripts/android-viewport.mjs')
  }
  const config = readFileSync(join(web, 'capacitor.config.ts'), 'utf8')
  assert.match(config, /SystemBars:\s*\{[^}]*insetsHandling:\s*'native'/)
  assert.match(config, /SystemBars:\s*\{[^}]*initialViewportFitValueHint:\s*'contain'/)
})

test('only Android switches to contain and a repeated sync preserves the keyboard setting', (t) => {
  const { run, read } = fixture(t)
  assert.match(source, /viewport-fit=cover/)
  for (const platform of ['ios', 'web']) {
    assert.equal(run(platform).status, 0)
    assert.equal(read(), source)
  }
  for (let pass = 0; pass < 2; pass++) {
    const result = run('android')
    assert.equal(result.status, 0, result.stderr)
    assert.equal(read(), source.replace('viewport-fit=cover', 'viewport-fit=contain'))
    assert.match(read(), /interactive-widget=resizes-content/)
  }
})

test('rejects a conflicting startup hint or an ambiguous viewport', (t) => {
  const { run, configure } = fixture(t, source + '<meta name="viewport" content="viewport-fit=cover">')
  assert.match(run('android').stderr, /Expected one viewport/)
  configure('cover')
  assert.match(run('android').stderr, /initialViewportFitValueHint=contain/)
})
