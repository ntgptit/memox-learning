import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = join(pkgRoot, '..', '..')

/**
 * The documents an agent follows when it works on ebooks. They cite source files of this package as `core/...`, `series/...` or
 * `volumes/...`, some with a line or a line range. Decision records (docs/architecture/decisions) tell what was true the day
 * they were written and are left out.
 */
function livingDocuments(): string[] {
  const folder = (rel: string, keep: (name: string) => boolean) =>
    readdirSync(join(repoRoot, rel))
      .filter(keep)
      .map((name) => `${rel}/${name}`)
  return [
    ...folder('docs/product/features/ebooks', (name) => name.endsWith('.md')),
    ...folder('docs/architecture', (name) => name.startsWith('ebook-') && name.endsWith('.md')),
    '.claude/skills/ebook-production/SKILL.md',
    'tools/ebook-pipeline/README.md',
  ].sort()
}

const CITED_SOURCE = /`((?:packages\/ebook-templates\/)?(?:src\/)?(?:core|series|volumes)\/[A-Za-z0-9_./-]+\.(?:tsx|ts|css))(?::(\d+)(?:[–-](\d+))?)?`/g

interface Citation {
  readonly where: string
  readonly source: string
  readonly lastLine: number | null
}

function citations(): Citation[] {
  const found: Citation[] = []
  for (const document of livingDocuments()) {
    readFileSync(join(repoRoot, document), 'utf8')
      .split('\n')
      .forEach((line, index) => {
        for (const match of line.matchAll(CITED_SOURCE)) {
          const source = match[1]!.replace(/^(?:packages\/ebook-templates\/)?(?:src\/)?/, '')
          const lastLine = match[3] ?? match[2]
          found.push({ where: `${document}:${index + 1}`, source, lastLine: lastLine === undefined ? null : Number(lastLine) })
        }
      })
  }
  return found
}

describe('the source files the ebook documents cite', () => {
  const cited = citations()

  it('finds the citations it is meant to check', () => {
    expect(cited.length).toBeGreaterThan(50)
    expect(cited.some((citation) => citation.lastLine !== null)).toBe(true)
  })

  it('cites no file that is gone: a file moved or split takes its citations with it', () => {
    const gone = cited.filter((citation) => !existsSync(join(pkgRoot, 'src', citation.source))).map((citation) => `${citation.where}: ${citation.source}`)
    expect(gone).toEqual([])
  })

  it('cites no line past the end of the file', () => {
    const pastTheEnd = cited
      .filter((citation) => citation.lastLine !== null && existsSync(join(pkgRoot, 'src', citation.source)))
      .filter((citation) => citation.lastLine! > readFileSync(join(pkgRoot, 'src', citation.source), 'utf8').split('\n').length)
      .map((citation) => `${citation.where}: ${citation.source}:${citation.lastLine}`)
    expect(pastTheEnd).toEqual([])
  })
})
