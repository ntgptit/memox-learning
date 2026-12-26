import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { customBlockRevealPolicy, ebookChapterDocumentSchema, getCustomBlockValidator } from '../src/schema.ts'

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const DOOR = 'src/schema.ts'

function seriesCustomTypeIds(): string[] {
  const seriesRoot = join(pkgRoot, 'src/series')
  const ids: string[] = []
  for (const series of readdirSync(seriesRoot)) {
    const blocks = join(seriesRoot, series, 'blocks')
    if (!existsSync(blocks)) continue
    for (const file of readdirSync(blocks).filter((name) => name.endsWith('.schema.ts'))) {
      const source = readFileSync(join(blocks, file), 'utf8')
      for (const match of source.matchAll(/_TYPE_ID = '([^']+)'/g)) ids.push(match[1]!)
    }
  }
  return ids
}

const LOADED_AT_ONCE = /^(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm

/** Every file the entry loads when it is imported: `import type` is erased and `import()` loads nothing until it is called. */
function staticClosure(entry: string): string[] {
  const seen = new Set<string>()
  const queue = [entry]
  while (queue.length > 0) {
    const rel = queue.pop()!
    if (seen.has(rel)) continue
    seen.add(rel)
    if (rel.startsWith('package:') || !/\.tsx?$/.test(rel)) continue
    for (const match of readFileSync(join(pkgRoot, rel), 'utf8').matchAll(LOADED_AT_ONCE)) {
      const specifier = match[1]!
      queue.push(specifier.startsWith('.') ? posix.normalize(posix.join(posix.dirname(rel), specifier)) : `package:${specifier}`)
    }
  }
  return [...seen].sort()
}

describe('the ./schema door of the package', () => {
  it('is what the package exports as ./schema', () => {
    const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8')) as { exports: Record<string, string> }
    expect(relative(pkgRoot, join(pkgRoot, pkg.exports['./schema']!))).toBe(DOOR)
  })

  it('registers every custom block of every series, with no kit loaded', () => {
    const ids = seriesCustomTypeIds()
    expect(ids.length).toBeGreaterThanOrEqual(5)
    for (const id of ids) expect(getCustomBlockValidator(id, 1), id).toBeDefined()
  })

  it('knows that the listening transcript of TOPIK is shown only after a check, and refuses a page that could not unlock it', () => {
    const type = 'topik/topik-2-recipe:listening-transcript'
    expect(customBlockRevealPolicy(type)).toBe('after-check')
    const parsed = ebookChapterDocumentSchema.safeParse({
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'content-page',
          blocks: [
            {
              blockId: 'lt1',
              kind: 'custom',
              payload: { customTypeId: type, payloadVersion: 1, fallbackText: 'x', data: { speakers: [{ speakerId: 'm', name: 'M' }], lines: [{ lineId: 'l1', speakerId: 'm', text: 'x' }] } },
            },
          ],
        },
      ],
    })
    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['pages.0.blocks.0'])
  })

  it('is pure TypeScript: what it loads at once holds no component, no stylesheet and no React', () => {
    const closure = staticClosure(DOOR)
    expect(closure).toContain('src/volumes/topik/topik-2-recipe/manifest.ts')
    expect(closure).toContain('src/series/topik/blocks/listening-transcript.schema.ts')
    expect(closure.filter((rel) => rel.startsWith('package:'))).toEqual(['package:zod'])
    expect(closure.filter((rel) => !rel.startsWith('package:') && !rel.endsWith('.ts'))).toEqual([])
    expect(closure.filter((rel) => /(?:^|\/)(?:kit|index)\.tsx?$/.test(rel) && !rel.startsWith('src/core/'))).toEqual([])
  })
})
