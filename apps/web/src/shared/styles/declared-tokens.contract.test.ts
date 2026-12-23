import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SET_BY_LIBRARY: readonly { name: RegExp; why: string }[] = [
  { name: /^--(?:anchor-width|available-height|available-width|transform-origin)$/, why: 'the positioner of Base UI sets it on the popup' },
  { name: /^--toast-/, why: 'the toast of Base UI sets it on each toast' },
  { name: /^--text-/, why: 'the type scale of the Tailwind theme' },
]
const READ = /\(\s*(--[\w-]+)\s*\)/g
const SET = [/(--[\w-]+)\s*:(?!:)/g, /['"`](--[\w-]+)['"`]/g]

const srcDir = join(__dirname, '..', '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'dev' ? [] : sourceFiles(path)
    return /\.(?:tsx?|css)$/.test(entry.name) && !/\.test\.tsx?$|routeTree\.gen/.test(entry.name) ? [path] : []
  })
}

describe('a colour or size token that a component reads is declared', () => {
  it('has no var(--name) without a fallback that no stylesheet or component sets: the browser would draw it black or drop the line', () => {
    const files = sourceFiles(srcDir).map((path) => ({ name: relative(srcDir, path).replace(/\\/g, '/'), text: readFileSync(path, 'utf8') }))
    const declared = new Set(files.flatMap(({ text }) => SET.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[1]!))))
    const missing = files.flatMap(({ name, text }) =>
      [...text.matchAll(READ)]
        .map((match) => match[1]!)
        .filter((token) => !declared.has(token) && !SET_BY_LIBRARY.some((entry) => entry.name.test(token)))
        .map((token) => `${name}: ${token}`),
    )
    expect(missing).toEqual([])
  })
})
