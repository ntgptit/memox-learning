import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = join(pkgRoot, 'src')
const bundleCheck = pathToFileURL(resolve(pkgRoot, '../../scripts/check-production-bundle.mjs')).href

function findMarkers(text: string, markers: readonly string[]): string[] {
  return markers.filter((marker) => text.includes(marker))
}

/** Kit code ships in the production bundle, so it may not hold a mark that `check-production-bundle.mjs` reads as development-only code. */
describe('development-only marks in kit sources', () => {
  it('finds none in src', async () => {
    const { DEV_MARKERS } = (await import(/* @vite-ignore */ bundleCheck)) as { DEV_MARKERS: readonly string[] }
    expect(findMarkers('<div data-gallery-turns="">', DEV_MARKERS)).toEqual(['data-gallery-'])

    const files = readdirSync(srcRoot, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(?:tsx?|css)$/.test(file))
    expect(files.length).toBeGreaterThan(100)
    const found = files.flatMap((file) => {
      const full = join(srcRoot, file)
      return findMarkers(readFileSync(full, 'utf8'), DEV_MARKERS).map((marker) => `${relative(pkgRoot, full)}: ${marker}`)
    })
    expect(found).toEqual([])
  })
})
