import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const repoRoot = fileURLToPath(new URL('../../../../../', import.meta.url))
const indexCssPath = join(repoRoot, 'apps/web/src/index.css')
const ebookSrcDir = join(repoRoot, 'packages/ebook-templates/src')
const readingKitPath = join(ebookSrcDir, 'core/kit/reading/index.tsx')

describe('Tailwind @source for @memox/ebook-templates (WBS-EBK-FND-01)', () => {
  it('scans packages/ebook-templates/src and never scans fixtures or tests', () => {
    const css = readFileSync(indexCssPath, 'utf8')
    expect(css).toContain('@source "../../../packages/ebook-templates/src";')
    expect(css).not.toMatch(/@source\s+["'][^"']*ebook-templates\/(?:fixtures|tests)/)
    expect(existsSync(readingKitPath)).toBe(true)
    const kitSource = readFileSync(readingKitPath, 'utf8')
    expect(kitSource).toContain('ebook-reading-surface')
    expect(kitSource).toContain('max-w-3xl')
  })
})
