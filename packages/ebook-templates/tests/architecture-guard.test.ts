import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { fallbackReadingKit } from '../src/core/kit/reading/index.tsx'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(pkgRoot, '../..')
const srcRoot = join(pkgRoot, 'src')

const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const FORBIDDEN_PACKAGES = [/^@supabase\//, /^@powersync\//, /^@tanstack\//, /^@\/|^apps\/web/]

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

function toPosix(p: string): string {
  return p.split(sep).join('/')
}

export function extractSpecifiers(source: string): Array<{ specifier: string; dynamic: boolean }> {
  const results: Array<{ specifier: string; dynamic: boolean }> = []
  const staticRe = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g
  for (const match of source.matchAll(staticRe)) {
    const spec = match[1]
    if (spec !== undefined) results.push({ specifier: spec, dynamic: false })
  }
  const dynamicRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const match of source.matchAll(dynamicRe)) {
    const spec = match[1]
    if (spec !== undefined) results.push({ specifier: spec, dynamic: true })
  }
  return results
}

function resolveRelativeTarget(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null
  return toPosix(relative(pkgRoot, resolve(dirname(fromFile), specifier)))
}

function layerOf(relPath: string): { layer: 'core-schema' | 'core' | 'series' | 'volume' | 'registry' | 'other'; key?: string } {
  if (relPath.startsWith('src/core/schema/')) return { layer: 'core-schema' }
  if (relPath.startsWith('src/core/')) return { layer: 'core' }
  if (relPath === 'src/volumes/registry.ts') return { layer: 'registry' }
  const seriesMatch = /^src\/series\/([^/]+)\//.exec(relPath)
  if (seriesMatch) return { layer: 'series', key: seriesMatch[1] }
  const volumeMatch = /^src\/volumes\/([^/]+\/[^/]+)\//.exec(relPath)
  if (volumeMatch) return { layer: 'volume', key: volumeMatch[1] }
  return { layer: 'other' }
}

export function checkVolumeCssScoping(relPath: string, css: string): string[] {
  const volumeMatch = /^src\/volumes\/([^/]+\/[^/]+)\//.exec(relPath)
  if (!volumeMatch) return []
  const templateKey = volumeMatch[1]
  const expectedAttr = `[data-book="${templateKey}"]`
  const violations: string[] = []
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const blockRe = /([^{}@][^{}]*)\{/g
  for (const match of stripped.matchAll(blockRe)) {
    const selectorGroup = (match[1] ?? '').trim()
    if (selectorGroup.length === 0 || selectorGroup.startsWith('from') || selectorGroup.startsWith('to') || /^\d+%$/.test(selectorGroup)) continue
    for (const selector of selectorGroup.split(',')) {
      const trimmed = selector.trim()
      if (trimmed.length === 0) continue
      if (!trimmed.includes(expectedAttr)) {
        violations.push(`${relPath}: selector "${trimmed}" must be scoped under ${expectedAttr}`)
      }
    }
  }
  return violations
}

describe('@memox/ebook-templates architecture & dependency guard (WBS-EBK-FND-01)', () => {
  const srcFiles = walk(srcRoot)
  const codeFiles = srcFiles.filter((file) => CODE_EXT.has(extname(file)))
  const cssFiles = srcFiles.filter((file) => extname(file) === '.css')

  it('enforces layer boundaries across static imports, dynamic imports, relative paths, and re-exports', () => {
    const violations: string[] = []

    for (const file of codeFiles) {
      const rel = toPosix(relative(pkgRoot, file))
      const sourceLayer = layerOf(rel)
      const content = readFileSync(file, 'utf8')

      for (const { specifier, dynamic } of extractSpecifiers(content)) {
        for (const forbidden of FORBIDDEN_PACKAGES) {
          if (forbidden.test(specifier)) {
            violations.push(`${rel}: forbidden dependency "${specifier}"`)
          }
        }

        if (sourceLayer.layer === 'core-schema' && /^(?:react|react-dom)(?:\/|$)/.test(specifier)) {
          violations.push(`${rel}: ./schema must be pure TypeScript with no React import ("${specifier}")`)
        }

        const targetRel = resolveRelativeTarget(file, specifier)
        if (targetRel === null) continue

        if (targetRel.startsWith('fixtures/') || targetRel.startsWith('tests/')) {
          violations.push(`${rel}: production src/ must not import "${specifier}" (${targetRel})`)
        }
        if (targetRel.startsWith('..')) {
          violations.push(`${rel}: package src/ must not escape package root ("${specifier}")`)
        }

        const targetLayer = layerOf(targetRel)

        if ((sourceLayer.layer === 'core' || sourceLayer.layer === 'core-schema') && !dynamic) {
          if (targetLayer.layer === 'registry' || targetLayer.layer === 'volume' || targetLayer.layer === 'series') {
            violations.push(`${rel}: core must not statically import ${targetLayer.layer} ("${specifier}")`)
          }
        }

        if (sourceLayer.layer === 'series') {
          if (targetLayer.layer === 'volume' || targetLayer.layer === 'registry') {
            violations.push(`${rel}: series must not import ${targetLayer.layer} ("${specifier}")`)
          }
          if (targetLayer.layer === 'series' && targetLayer.key !== sourceLayer.key) {
            violations.push(`${rel}: cross-series import "${sourceLayer.key}" -> "${targetLayer.key}"`)
          }
        }

        if (sourceLayer.layer === 'volume') {
          if (targetLayer.layer === 'volume' && targetLayer.key !== sourceLayer.key) {
            violations.push(`${rel}: cross-volume import "${sourceLayer.key}" -> "${targetLayer.key}"`)
          }
          if (targetLayer.layer === 'registry') {
            violations.push(`${rel}: volume must not import registry ("${specifier}")`)
          }
        }
      }
    }

    expect(violations).toEqual([])
  })

  it('requires every volume stylesheet selector to be scoped under [data-book="<templateKey>"]', () => {
    const violations = cssFiles.flatMap((file) => checkVolumeCssScoping(toPosix(relative(pkgRoot, file)), readFileSync(file, 'utf8')))
    expect(violations).toEqual([])
    expect(checkVolumeCssScoping('src/volumes/korean-general/book-1/styles/palette.css', '.header { color: red; }')).toHaveLength(1)
    expect(checkVolumeCssScoping('src/volumes/korean-general/book-1/styles/palette.css', '[data-book="korean-general/book-1"] .header { color: red; }')).toEqual([])
  })

  it('prevents fixtures from ever being imported in non-dev apps/web/src production code', () => {
    const webSrc = join(repoRoot, 'apps/web/src')
    const webFiles = walk(webSrc).filter((file) => CODE_EXT.has(extname(file)) && !/\.test\.tsx?$/.test(file) && !/[\\/]dev[\\/._]/.test(file))
    const violations: string[] = []
    for (const file of webFiles) {
      const content = readFileSync(file, 'utf8')
      if (content.includes('ebook-templates/fixtures') || content.includes('ebook-templates/dev-fixtures')) {
        violations.push(`${toPosix(relative(repoRoot, file))}: imports ebook-templates fixtures in production code`)
      }
    }
    expect(violations).toEqual([])
  })

  it('catches deliberate violations in helper checks', () => {
    const sample = `
      import React from 'react'
      export { x } from '../../volumes/korean-general/book-1/index.ts'
      const lazy = () => import('../volumes/korean-general/book-1/index.ts')
    `
    expect(extractSpecifiers(sample)).toEqual([
      { specifier: 'react', dynamic: false },
      { specifier: '../../volumes/korean-general/book-1/index.ts', dynamic: false },
      { specifier: '../volumes/korean-general/book-1/index.ts', dynamic: true },
    ])
  })

  it('prevents core/strategies from importing registry, series, volumes, or core/kit (preventing ESM cycles)', () => {
    const strategyFiles = codeFiles.filter((file) => toPosix(relative(pkgRoot, file)).startsWith('src/core/strategies/'))
    const violations: string[] = []
    for (const file of strategyFiles) {
      const rel = toPosix(relative(pkgRoot, file))
      const content = readFileSync(file, 'utf8')
      for (const { specifier } of extractSpecifiers(content)) {
        const targetRel = resolveRelativeTarget(file, specifier)
        if (targetRel === null) continue
        const targetLayer = layerOf(targetRel)
        if (targetLayer.layer === 'registry' || targetLayer.layer === 'series' || targetLayer.layer === 'volume') {
          violations.push(`${rel}: core/strategies must not import ${targetLayer.layer} ("${specifier}")`)
        }
        if (targetRel.startsWith('src/core/kit/')) {
          violations.push(`${rel}: core/strategies must not import core/kit ("${specifier}") — breaks ESM cycle isolation`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('forbids paint containment and content-visibility in shared Core stylesheets so volumes opt in explicitly', () => {
    const coreCssFiles = cssFiles.filter((file) => toPosix(relative(pkgRoot, file)).startsWith('src/core/styles/'))
    const violations: string[] = []
    for (const file of coreCssFiles) {
      const rel = toPosix(relative(pkgRoot, file))
      const stripped = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      if (/\bcontent-visibility\s*:/i.test(stripped)) {
        violations.push(`${rel}: shared Core CSS must not set content-visibility (volumes opt in under [data-book=...])`)
      }
      if (/\bcontain\s*:\s*[^;]*\b(?:paint|strict|content)\b/i.test(stripped)) {
        violations.push(`${rel}: shared Core CSS must not set paint/strict/content containment (volumes opt in under [data-book=...])`)
      }
    }
    expect(violations).toEqual([])
  })

  it('forbids :has(> div) deep core DOM hacks in volume kit CSS', () => {
    const volumeKitCss = cssFiles.filter((file) => /^src\/volumes\/.+\/kit\/[^/]+\.css$/.test(toPosix(relative(pkgRoot, file))))
    const violations: string[] = []
    for (const file of volumeKitCss) {
      const rel = toPosix(relative(pkgRoot, file))
      const content = readFileSync(file, 'utf8')
      if (/:has\(\s*>\s*div/.test(content)) {
        violations.push(`${rel}: must not use :has(> div...) selector reaching into Core DOM`)
      }
    }
    expect(violations).toEqual([])
  })

  it('locks EbookTemplateKit root keys and requires all 5 strategies on every registered volume and fallbackReadingKit', async () => {
    const ALLOWED_KIT_KEYS = new Set(['coreKit', 'optionalCapabilities', 'strategies'])
    const REQUIRED_STRATEGIES = ['pageLayout', 'chart', 'question', 'writeSurface', 'audioTrigger'] as const

    const contractSrc = readFileSync(join(srcRoot, 'core/kit/contract.ts'), 'utf8')
    const ifaceMatch = /export interface EbookTemplateKit\s*\{([^}]*)\}/.exec(contractSrc)
    expect(ifaceMatch).not.toBeNull()
    const declaredKeys = [...ifaceMatch![1]!.matchAll(/^\s*(?:readonly\s+)?([a-zA-Z0-9_]+)\??\s*:/gm)].map((m) => m[1]!)
    expect(declaredKeys.sort()).toEqual([...ALLOWED_KIT_KEYS].sort())

    const entries: Array<{ name: string; kit: unknown }> = [{ name: 'fallbackReadingKit', kit: fallbackReadingKit }]
    for (const manifest of listRegisteredVolumes()) {
      const volume = await loadVolumeDefinition(manifest.templateKey)
      expect(volume, manifest.templateKey).not.toBeNull()
      entries.push({ name: manifest.templateKey, kit: volume!.kit })
    }

    for (const { name, kit } of entries) {
      const record = kit as Record<string, unknown>
      for (const key of Object.keys(record)) {
        expect(ALLOWED_KIT_KEYS.has(key), `${name}: forbidden root key "${key}"`).toBe(true)
      }
      const strategies = record.strategies as Record<string, Record<string, unknown> | null | undefined> | undefined
      expect(strategies, `${name}: missing strategies`).toBeDefined()
      for (const strategyKey of REQUIRED_STRATEGIES) {
        const strat = strategies?.[strategyKey]
        expect(strat && typeof strat === 'object', `${name}: missing strategies.${strategyKey}`).toBe(true)
        expect(typeof strat?.id, `${name}: strategies.${strategyKey}.id must be string`).toBe('string')
      }
    }
  })
})
