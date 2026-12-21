import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { TARGETS, decodePng, encodeIco, encodePng, generate, readIco } from './brand-icons.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '../..')
const ICON_DIRS = ['apps/web/public/icons', 'apps/web/android/app/src/main/res', 'apps/web/ios/App/App/Assets.xcassets']

const alphaAt = (png, x, y) => (png.channels === 4 ? png.pixels[(y * png.width + x) * 4 + 3] : 255)

describe('targets', () => {
  it('cover every committed launcher, splash and web icon image, under the same name and path', () => {
    const committed = execFileSync('git', ['ls-files', ...ICON_DIRS], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter((file) => /\.png$/.test(file))
    const targetFiles = new Set(TARGETS.map((target) => target.file))
    assert.deepEqual(committed.filter((file) => !targetFiles.has(file)), [])
    assert.ok(targetFiles.has('apps/web/public/favicon.ico'))
    assert.ok(targetFiles.has('apps/web/public/icons/og-image.png'))
  })

  it('keep the size of every committed image', () => {
    for (const target of TARGETS.filter((item) => item.file.endsWith('.png') && item.file !== 'apps/web/public/icons/og-image.png')) {
      const png = decodePng(readFileSync(join(ROOT, target.file)), { header: true })
      assert.deepEqual([png.width, png.height], [target.width, target.height], target.file)
    }
  })
})

describe('encoders', () => {
  it('a PNG survives encode and decode, with and without alpha', () => {
    const rgba = Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 0, 0, 0, 255, 128, 9, 9, 9, 255])
    const back = decodePng(encodePng({ width: 2, height: 2, channels: 4, pixels: rgba }))
    assert.deepEqual([back.width, back.height, back.channels, [...back.pixels]], [2, 2, 4, [...rgba]])
    const rgb = Uint8Array.from([1, 2, 3, 4, 5, 6])
    const opaque = decodePng(encodePng({ width: 2, height: 1, channels: 3, pixels: rgb }))
    assert.deepEqual([opaque.channels, [...opaque.pixels]], [3, [...rgb]])
  })

  it('an ICO holds each PNG with its size and a correct offset', () => {
    const images = [16, 32].map((size) => ({ size, png: encodePng({ width: size, height: size, channels: 4, pixels: new Uint8Array(size * size * 4) }) }))
    const entries = readIco(encodeIco(images))
    assert.deepEqual(
      entries.map((entry) => entry.size),
      [16, 32],
    )
    for (const [index, entry] of entries.entries()) assert.deepEqual(entry.png, images[index].png)
  })
})

describe('generated in the browser', () => {
  let out
  before(async () => {
    out = mkdtempSync(join(tmpdir(), 'brand-icons-'))
    await generate({ root: ROOT, out })
  })
  after(() => rmSync(out, { recursive: true, force: true }))

  it('writes every target at its size', () => {
    for (const target of TARGETS) {
      const bytes = readFileSync(join(out, target.file))
      if (target.file.endsWith('.ico')) {
        assert.deepEqual(
          readIco(bytes).map((entry) => entry.size),
          target.sizes,
        )
        continue
      }
      if (!target.file.endsWith('.png')) continue
      const png = decodePng(bytes)
      assert.deepEqual([png.width, png.height], [target.width, target.height], target.file)
    }
  })

  it('the favicon has an alpha channel: the letters are cut through and the corners are clear, the tile and the gap between M and X stay solid', () => {
    for (const size of [16, 32]) {
      const png = decodePng(readFileSync(join(out, `apps/web/public/icons/favicon-${size}.png`)))
      const at = (unit) => Math.floor((unit * size) / 32)
      assert.equal(png.channels, 4)
      assert.equal(alphaAt(png, 0, 0), 0, `corner of ${size}`)
      assert.ok(alphaAt(png, at(5), at(16)) < 64, `stem of the M at ${size}: ${alphaAt(png, at(5), at(16))}`)
      assert.equal(alphaAt(png, at(16), at(4)), 255, `tile of ${size}`)
      assert.ok(alphaAt(png, at(16), at(16)) > 200, `gap between M and X at ${size}: ${alphaAt(png, at(16), at(16))}`)
    }
  })

  it('the icons a store or a launcher shows on its own are opaque (iOS refuses alpha)', () => {
    for (const file of ['apps/web/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 'apps/web/public/icons/apple-touch-icon-180.png', 'apps/web/public/icons/maskable-512.png']) {
      assert.equal(decodePng(readFileSync(join(out, file))).channels, 3, file)
    }
  })

  it('draws the colours of the logo: the violet tile with a white monogram, the white splash with the violet mark', () => {
    const rgbAt = (png, x, y) => [...png.pixels.subarray((y * png.width + x) * png.channels, (y * png.width + x) * png.channels + 3)]
    const icon = decodePng(readFileSync(join(out, 'apps/web/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')))
    assert.deepEqual(rgbAt(icon, 10, 10), [0x5b, 0x3f, 0xe4])
    const stem = Math.round(512 - (1024 * (58 / 96)) / 2 + (6.5 / 32) * 1024 * (58 / 96))
    assert.deepEqual(rgbAt(icon, stem, 512), [255, 255, 255], 'the left stem of the M')
    const splash = decodePng(readFileSync(join(out, 'apps/web/android/app/src/main/res/drawable-port-mdpi/splash.png')))
    assert.deepEqual(rgbAt(splash, 5, 5), [255, 255, 255])
    assert.deepEqual(rgbAt(splash, 160, 240 - 30), [0x5b, 0x3f, 0xe4], 'the top of the mark')
    const darkSplash = decodePng(readFileSync(join(out, 'apps/web/ios/App/App/Assets.xcassets/Splash.imageset/splash-dark-2732x2732.png')))
    assert.deepEqual(rgbAt(darkSplash, 5, 5), [0x12, 0x10, 0x24])
    assert.equal(darkSplash.channels, 3)
  })

  it('the Android adaptive icon has a transparent foreground over the brand violet background', () => {
    const foreground = decodePng(readFileSync(join(out, 'apps/web/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png')))
    assert.equal(alphaAt(foreground, 0, 0), 0)
    assert.match(readFileSync(join(out, 'apps/web/android/app/src/main/res/values/ic_launcher_background.xml'), 'utf8'), /#5B3FE4/)
  })

  it('gives the same bytes when run again', async () => {
    const again = mkdtempSync(join(tmpdir(), 'brand-icons-again-'))
    try {
      const only = ['apps/web/public/icons/favicon-16.png', 'apps/web/public/favicon.ico', 'apps/web/public/icons/og-image.png', 'apps/web/public/icons/maskable-512.png']
      await generate({ root: ROOT, out: again, only })
      for (const file of only) assert.ok(readFileSync(join(again, file)).equals(readFileSync(join(out, file))), file)
    } finally {
      rmSync(again, { recursive: true, force: true })
    }
  })
})
