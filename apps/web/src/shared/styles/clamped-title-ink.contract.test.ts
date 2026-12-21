import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const SRC = fileURLToPath(new URL('../../', import.meta.url))
const INK_ROOM = ['-mt-1', 'pt-1', 'md:-mt-4', 'md:-mb-1', 'md:pt-4', 'md:pb-1']

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
  })
}

const clampedTitles = (source: string) =>
  [...source.matchAll(/(['"`])((?:(?!\1)[^\n])*)\1/g)]
    .map((match) => match[2]!.split(/\s+/))
    .filter((classes) => classes.some((name) => name === 'type-display' || name === 'type-title') && classes.some((name) => /(^|:)line-clamp-\d/.test(name)))

const missingRoom = (classes: string[]) => INK_ROOM.filter((name) => !classes.includes(name))

describe('a clamped screen title', () => {
  it('is found by the scan (guards against a silently empty search)', () => {
    expect(sources(SRC).flatMap((path) => clampedTitles(readFileSync(path, 'utf8'))).length).toBeGreaterThan(0)
  })

  it('reports a clamp without room', () => {
    expect(clampedTitles('<h1 className="line-clamp-2 type-display" />').map(missingRoom)).toEqual([INK_ROOM])
  })

  it('leaves room inside its clip box for stacked Vietnamese marks (Ổ rises 1.19 em, the dot of ậ sinks 0.25 em)', () => {
    const offenders = sources(SRC).flatMap((path) =>
      clampedTitles(readFileSync(path, 'utf8'))
        .map(missingRoom)
        .filter((missing) => missing.length > 0)
        .map((missing) => `${relative(SRC, path)}: ${missing.join(' ')}`),
    )
    expect(offenders).toEqual([])
  })
})
