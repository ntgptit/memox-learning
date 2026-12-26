import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../src')

function readAll(ext: RegExp): Array<{ file: string; text: string }> {
  return readdirSync(srcRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && ext.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
}

// A declaration that reads an undefined custom property is dropped silently: the border or colour just never shows.
describe('CSS custom properties', () => {
  it('every book token read without a fallback is defined in this package', () => {
    const css = readAll(/\.css$/)
    const defined = new Set(
      [...css, ...readAll(/\.tsx?$/)].flatMap(({ text }) => [...text.matchAll(/(--[\w-]+)['"]?\s*[:\]]/g)].map((m) => m[1]!)),
    )
    const undefinedReads = css.flatMap(({ file, text }) =>
      [...text.matchAll(/var\((--(?:kgiu|eb|tr|kg|sj)-[\w-]+)\s*\)/g)]
        .filter((m) => !defined.has(m[1]!))
        .map((m) => `${file.slice(srcRoot.length + 1)}: ${m[1]!}`),
    )
    expect(undefinedReads).toEqual([])
  })

  it('defines every --sj-* variable read by series/sejong inside each Sejong volume palette independently', () => {
    const seriesCss = readAll(/\.css$/).filter(({ file }) => file.replace(/\\/g, '/').includes('/series/sejong/'))
    const needed = new Set(
      seriesCss.flatMap(({ text }) => [
        ...[...text.matchAll(/var\((--sj-[\w-]+)\s*\)/g)].map((m) => m[1]!),
        ...[...text.matchAll(/var\((--sj-[\w-]+)\s*,\s*#[0-9a-fA-F]{3,8}\s*\)/g)].map((m) => m[1]!),
      ]),
    )
    expect(needed.size).toBeGreaterThan(0)

    const sejongPalettes = readAll(/palette\.css$/).filter(({ file }) => file.replace(/\\/g, '/').includes('/volumes/sejong/'))
    expect(sejongPalettes.length).toBeGreaterThan(0)

    for (const { file, text } of sejongPalettes) {
      const definedInPalette = new Set([...text.matchAll(/(--sj-[\w-]+)\s*:/g)].map((m) => m[1]!))
      const missing = [...needed].filter((token) => !definedInPalette.has(token))
      expect(missing, file.slice(srcRoot.length + 1)).toEqual([])
    }
  })
})
