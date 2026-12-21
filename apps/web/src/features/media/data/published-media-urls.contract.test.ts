/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { PUBLISHED_MEDIA_READ_LIMIT } from './published-media-urls'

const repoRoot = fileURLToPath(new URL('../../../../../../', import.meta.url))
const READER = 'apps/web/src/features/media/data/published-media-urls.ts'

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
  })
}

describe('published media read contract', () => {
  it('asks for no more ids at once than the media function accepts', () => {
    const handler = readFileSync(join(repoRoot, 'supabase/functions/media/core/handler.ts'), 'utf8')
    const serverLimit = /const MAX_READ_URLS = (\d+)/.exec(handler)?.[1]
    expect(serverLimit).toBeDefined()
    expect(PUBLISHED_MEDIA_READ_LIMIT).toBe(Number(serverLimit))
  })

  it('reads published media addresses through one batching reader only', () => {
    const callers = sources(join(repoRoot, 'apps/web/src'))
      .filter((path) => /action:\s*'read-urls'/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(repoRoot, path).split('\\').join('/'))
    expect(callers).toEqual([READER])
  })
})
