import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { fallbackReadingKit } from '../src/core/kit/reading/index.tsx'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'
import {
  checkAppearanceInterpretationAst,
  checkBookCssDomCoupling,
  checkCorePrivateTokens,
  checkImportsCanBeFollowed,
  checkLineCountCap,
  checkSeriesNoChildPropsAccessAst,
  checkStrategyBooleanMembersAst,
  collectPrivateStyleTokens,
  countFileLines,
  extractSpecifiers,
  formatRel,
} from './architecture-guard-checks.ts'
import { checkBookCssCoreSpecificityTies, checkDarkSelectorsSpareLightPaper, LIGHT_PAPER_EXCLUSION, splitTopLevelSelectors } from './architecture-guard-css.ts'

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
    for (const selector of splitTopLevelSelectors(selectorGroup)) {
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
    const sideEffectsFirst = `
      import '@fontsource/noto-serif-kr/400.css'
      import '../../../series/korean-general/series.css'
      import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
    `
    expect(extractSpecifiers(sideEffectsFirst).map((entry) => entry.specifier)).toEqual([
      '@fontsource/noto-serif-kr/400.css',
      '../../../series/korean-general/series.css',
      '../../../core/kit/contract.ts',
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

  it('forbids :has(> div) and DOM-coupled child tag selectors in series and volume CSS (G-e)', () => {
    const bookCss = cssFiles.filter((file) => {
      const rel = formatRel(pkgRoot, file)
      return rel.startsWith('src/series/') || rel.startsWith('src/volumes/')
    })
    const PREEXISTING_CSS_DOM_ALLOWLIST: Readonly<Record<string, number>> = {
      'src/series/topik/styles/page.css': 3,
      'src/series/topik/styles/recipe.css': 2,
    }
    const unexpected: string[] = []
    for (const file of bookCss) {
      const rel = formatRel(pkgRoot, file)
      const hits = checkBookCssDomCoupling(rel, readFileSync(file, 'utf8'))
      const allowed = PREEXISTING_CSS_DOM_ALLOWLIST[rel] ?? 0
      if (hits.length > allowed) {
        unexpected.push(...hits)
      }
    }
    expect(unexpected).toEqual([])
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.x:has(> div > p) { color: red; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.eb-dialogue > div:first-child { padding: 0; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.eb-dialogue div:first-child { padding: 0; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.eb-dialogue\n  > div { padding: 0; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '[data-slot="body"] > div { border: 0; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.x > :nth-child(2) { color: red; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.x:has(p) { color: red; }')).toHaveLength(1)
    expect(checkBookCssDomCoupling('src/series/demo/s.css', '.eb-dialogue [data-slot="body"] { padding: 0; }')).toEqual([])
  })

  it('forbids series/volume private classes, data-* tokens, and templateKeys inside src/core (G-a)', () => {
    const coreCss = cssFiles
      .filter((file) => formatRel(pkgRoot, file).startsWith('src/core/styles/'))
      .map((file) => readFileSync(file, 'utf8'))
    const bookCss = cssFiles
      .filter((file) => {
        const rel = formatRel(pkgRoot, file)
        return rel.startsWith('src/series/') || rel.startsWith('src/volumes/')
      })
      .map((file) => readFileSync(file, 'utf8'))
    const conformance = JSON.parse(readFileSync(resolve(pkgRoot, 'series-conformance.json'), 'utf8')) as { classPrefix: Record<string, string> }
    const books = {
      series: readdirSync(resolve(pkgRoot, 'src/volumes'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name),
      prefixes: Object.values(conformance.classPrefix),
    }
    const privateTokens = collectPrivateStyleTokens(coreCss, bookCss, books)

    const PREEXISTING_CORE_TOKEN_ALLOWLIST: Readonly<Record<string, number>> = {
      'src/core/blocks/artifact-surfaces.tsx': 1,
      'src/core/blocks/chart-marks.tsx': 1,
      'src/core/blocks/chart-pie.tsx': 1,
      'src/core/blocks/chart-svg.tsx': 2,
      'src/core/blocks/content-blocks.tsx': 1,
      'src/core/primitives/book-table-notes.tsx': 2,
      'src/core/renderer/ebook-chapter-renderer.tsx': 1,
      'src/core/schema/diff-semantics.ts': 2,
      'src/core/schema/document.ts': 6,
      'src/core/schema/evidence.ts': 4,
      'src/core/strategies/chart-print.tsx': 1,
      'src/core/strategies/page-layout.tsx': 6,
      'src/core/study-guide/context.tsx': 1,
      'src/core/study-guide/evidence-overlay.tsx': 3,
      'src/core/study-guide/item-ownership.ts': 1,
      'src/core/styles/primitives.css': 16,
    }
    const coreFiles = srcFiles.filter((file) => {
      const rel = formatRel(pkgRoot, file)
      return rel.startsWith('src/core/') && (CODE_EXT.has(extname(file)) || extname(file) === '.css')
    })
    const unexpected: string[] = []
    for (const file of coreFiles) {
      const rel = formatRel(pkgRoot, file)
      const hits = checkCorePrivateTokens(rel, readFileSync(file, 'utf8'), privateTokens, books)
      const allowed = PREEXISTING_CORE_TOKEN_ALLOWLIST[rel] ?? 0
      if (hits.length > allowed) {
        unexpected.push(...hits)
      }
    }
    expect(unexpected).toEqual([])
    expect(
      checkCorePrivateTokens('src/core/blocks/fake.tsx', '<div className="kgiu-speech-bubble" />', privateTokens, books),
    ).toHaveLength(1)
    expect(
      checkCorePrivateTokens('src/core/blocks/fake.tsx', '<div className="sj-topic-tab" />', privateTokens, books),
    ).toHaveLength(1)
    expect(
      checkCorePrivateTokens('src/core/styles/fake.css', '.x { color: var(--sj-coral-ink); }', privateTokens, books),
    ).toHaveLength(1)
    expect(
      checkCorePrivateTokens('src/core/blocks/fake.tsx', '<div data-sj-page="vocab" />', privateTokens, books),
    ).toHaveLength(1)
    expect(
      checkCorePrivateTokens('src/core/blocks/fake.tsx', 'const key = "sejong/1"', privateTokens, books),
    ).toHaveLength(1)
  })

  it('knows the books by the folders and the prefixes they have today, not by a list written into the guard (G-a)', () => {
    const none = { classes: new Set<string>(), dataAttrs: new Set<string>() }
    const books = { series: ['yonsei', 'korean-general'], prefixes: ['ys-', 'kg-'] }
    const check = (line: string) => checkCorePrivateTokens('src/core/blocks/fake.tsx', line, none, books)
    expect(check("if (key === 'yonsei/book-1') return null")).toEqual(['src/core/blocks/fake.tsx:1: volume literal "yonsei/book-1"'])
    expect(check("if (key === 'korean-general/book-10') return null")).toEqual(['src/core/blocks/fake.tsx:1: volume literal "korean-general/book-10"'])
    expect(check("const id = 'yonsei/book-1:dialogue-box'")).toEqual(['src/core/blocks/fake.tsx:1: volume literal "yonsei/book-1:dialogue-box"'])
    expect(check('<div className="ys-dialogue" />')).toEqual(['src/core/blocks/fake.tsx:1: private token "ys-dialogue"'])
    expect(check('<td data-ys-rank="1" style={{ color: "var(--ys-ink)" }} className="eb-keys-row" />')).toEqual([
      'src/core/blocks/fake.tsx:1: private token "data-ys-rank"',
      'src/core/blocks/fake.tsx:1: private token "--ys-ink"',
    ])
    expect(check('<div className="rounded-ys-lg border-kg-2 eb-keys-row" style={{ color: "var(--eb-ys-ink)" }} />')).toEqual([])
    expect(check("import { x } from './books/yonsei.ts'")).toEqual([])
  })

  it('takes the private data attributes of a series from its prefix and its folder, so a series added later is covered (G-a)', () => {
    const books = { series: ['yonsei'], prefixes: ['ys-'] }
    const css = '[data-ebook-root][data-book^="yonsei/"] [data-ys-mode="drill"] .ys-card[data-slot="title"] { color: red; } [data-yonsei-part] { color: blue; }'
    const tokens = collectPrivateStyleTokens([], [css], books)
    expect([...tokens.dataAttrs].sort()).toEqual(['data-yonsei-part', 'data-ys-mode'])
    expect(checkCorePrivateTokens('src/core/blocks/fake.tsx', '<div data-ys-mode="drill" />', tokens, books)).toEqual(['src/core/blocks/fake.tsx:1: private token "data-ys-mode"'])
    expect(collectPrivateStyleTokens([], [css], { series: [], prefixes: [] }).dataAttrs.size).toBe(0)
  })

  it('forbids reading appearance semantics anywhere in src/core via strict allowlist (G-b / UO2-48)', () => {
    const coreTargetFiles = codeFiles.filter((file) => {
      const rel = formatRel(pkgRoot, file)
      return rel.startsWith('src/core/') && rel !== 'src/core/kit/reading/index.tsx'
    })
    const violations: string[] = []
    for (const file of coreTargetFiles) {
      const rel = formatRel(pkgRoot, file)
      violations.push(...checkAppearanceInterpretationAst(repoRoot, rel, readFileSync(file, 'utf8')))
    }
    const readingFile = join(srcRoot, 'core/kit/reading/index.tsx')
    violations.push(
      ...checkAppearanceInterpretationAst(repoRoot, 'src/core/kit/reading/index.tsx', readFileSync(readingFile, 'utf8'), {
        allowedStringValues: new Set(['prose', 'formula']),
      }),
    )
    expect(violations).toEqual([])

    const deliberateViolations = [
      'export function f(block: { appearance?: string }) { return block.appearance === "speech-bubble" }',
      'export function f({ appearance: look }: { appearance?: string }) { return look === "prose" }',
      'export function f(a?: string, b?: { appearance?: string }) { return b?.appearance && 1 }',
      'export function f(T: Record<string, number>, appearance?: string) { return T[appearance ?? ""] }',
      'export function f(appearance?: string) { const x = appearance ?? ""; return x }',
      'export function f(appearance?: string) { return String(appearance) }',
      'export function f(appearance?: string) { return `k-${appearance}` }',
      'export function f(fn: (v?: string) => void, appearance?: string) { return fn(appearance) }',
      'export function f(obj: Record<string, unknown>, appearance?: string) { return (appearance ?? "") in obj }',
      'export function f(appearance?: string) { return /x/.test(appearance ?? "") }',
      'export function f(block: { appearance?: string }) { return block["appearance"] }',
    ]
    for (const sample of deliberateViolations) {
      expect(checkAppearanceInterpretationAst(repoRoot, 'src/core/blocks/fake.tsx', sample).length, sample).toBeGreaterThanOrEqual(1)
    }
    expect(
      checkAppearanceInterpretationAst(
        repoRoot,
        'src/core/blocks/fake.tsx',
        'export function f(block: { appearance?: string }) { return <div data-appearance={block.appearance} /> }',
      ),
    ).toEqual([])
  })

  it('enforces file line-count caps across Core blocks, strategies, cue-table, and KGIU series (G-c)', () => {
    const PREEXISTING_LINE_CAPS: Readonly<Record<string, number>> = {
      'src/core/blocks/chart-vertical-layout.ts': 309,
      'src/core/blocks/content-blocks.tsx': 1261,
      'src/core/blocks/exercise-session.tsx': 328,
      'src/core/strategies/page-layout.tsx': 347,
    }
    const checkedFiles = srcFiles.filter((file) => {
      const rel = formatRel(pkgRoot, file)
      if (rel.startsWith('src/core/blocks/') && CODE_EXT.has(extname(file))) return true
      if (rel.startsWith('src/core/strategies/') && CODE_EXT.has(extname(file))) return true
      if (rel === 'src/core/primitives/book-cue-table.tsx') return true
      if (rel.startsWith('src/series/korean-grammar-in-use/') && (CODE_EXT.has(extname(file)) || extname(file) === '.css')) return true
      if (rel.startsWith('src/series/sejong/') && (CODE_EXT.has(extname(file)) || extname(file) === '.css')) return true
      if (rel.startsWith('src/volumes/sejong/') && (CODE_EXT.has(extname(file)) || extname(file) === '.css')) return true
      return false
    })
    const violations: string[] = []
    for (const file of checkedFiles) {
      const rel = formatRel(pkgRoot, file)
      const lines = countFileLines(file)
      const cap = PREEXISTING_LINE_CAPS[rel] ?? 300
      violations.push(...checkLineCountCap(rel, lines, cap))
    }
    expect(violations).toEqual([])
    expect(checkLineCountCap('src/core/blocks/fake.tsx', 301, 300)).toHaveLength(1)
    expect(checkLineCountCap('src/core/blocks/fake.tsx', 300, 300)).toEqual([])
  })

  it('forbids boolean members on *Strategy and strategy *Options types including aliases and disguised toggles (G-d / UO2-50)', () => {
    const coreTsFiles = codeFiles.filter((file) => formatRel(pkgRoot, file).startsWith('src/core/'))
    const violations: string[] = []
    for (const file of coreTsFiles) {
      const rel = formatRel(pkgRoot, file)
      violations.push(...checkStrategyBooleanMembersAst(repoRoot, rel, readFileSync(file, 'utf8')))
    }
    expect(violations).toEqual([])
    expect(
      checkStrategyBooleanMembersAst(
        repoRoot,
        'src/core/strategies/fake.ts',
        'export interface DemoStrategy { readonly id: string; readonly enabled?: boolean }',
      ),
    ).toHaveLength(1)
    expect(
      checkStrategyBooleanMembersAst(
        repoRoot,
        'src/core/strategies/fake.ts',
        'export type DemoStrategy = { readonly id: string; readonly mode?: "on" | "off" }',
      ),
    ).toHaveLength(1)
    expect(
      checkStrategyBooleanMembersAst(
        repoRoot,
        'src/core/strategies/fake.ts',
        'type Flag = boolean; export interface FillInlineFlowOptions { readonly flag?: Flag }',
      ),
    ).toHaveLength(1)
  })

  it('forbids inspecting React children or reading child .props in src/series and src/volumes', () => {
    const bookCodeFiles = codeFiles.filter((file) => {
      const rel = formatRel(pkgRoot, file)
      return rel.startsWith('src/series/') || rel.startsWith('src/volumes/')
    })
    const violations: string[] = []
    for (const file of bookCodeFiles) {
      const rel = formatRel(pkgRoot, file)
      violations.push(...checkSeriesNoChildPropsAccessAst(repoRoot, rel, readFileSync(file, 'utf8')))
    }
    expect(violations).toEqual([])
    expect(
      checkSeriesNoChildPropsAccessAst(
        repoRoot,
        'src/series/demo/x.tsx',
        'const rows = Children.toArray(props.rows); const p = isValidElement(rows[0]) ? rows[0].props : null;',
      ),
    ).toHaveLength(2)
    expect(
      checkSeriesNoChildPropsAccessAst(
        repoRoot,
        'src/series/demo/x.tsx',
        'export function Demo(props: { items: readonly { kind: string }[] }) { return props.items.length }',
      ),
    ).toEqual([])
  })

  it('forbids series/volume CSS from tying or losing specificity against Core primitives.css', () => {
    const coreCss = readFileSync(join(srcRoot, 'core/styles/primitives.css'), 'utf8')
    const LEGACY_TIE_CAPS: Readonly<Record<string, number>> = {
      'src/series/korean-general/styles/series.css': 20,
      'src/series/topik/styles/blocks.css': 38,
      'src/series/topik/styles/exam.css': 26,
      'src/series/topik/styles/page.css': 25,
      'src/series/topik/styles/recipe.css': 17,
    }
    const bookCssFiles = cssFiles.filter((file) => {
      const rel = formatRel(pkgRoot, file)
      return rel.startsWith('src/series/') || rel.startsWith('src/volumes/')
    })
    const unexpected: string[] = []
    for (const file of bookCssFiles) {
      const rel = formatRel(pkgRoot, file)
      const hits = checkBookCssCoreSpecificityTies(coreCss, rel, readFileSync(file, 'utf8'))
      const cap = LEGACY_TIE_CAPS[rel] ?? 0
      if (hits.length > cap) {
        unexpected.push(...hits)
      }
    }
    expect(unexpected).toEqual([])
    expect(
      checkBookCssCoreSpecificityTies(
        coreCss,
        'src/series/demo/styles.css',
        '[data-book="demo/a"] .eb-blank-input { font-size: 20px; }',
      ),
    ).toHaveLength(1)
    expect(
      checkBookCssCoreSpecificityTies(
        coreCss,
        'src/series/demo/styles.css',
        '[data-book="demo/a"] .demo-speaker { color: red; }',
      ),
    ).toHaveLength(1)
    expect(
      checkBookCssCoreSpecificityTies(
        coreCss,
        'src/series/demo/styles.css',
        '[data-ebook-root][data-book="demo/a"] .eb-blank-input { font-size: 20px; }',
      ),
    ).toEqual([])
  })

  it('keeps every .dark rule off light reading paper, for the same schemes the app leaves out of its dark: variant', () => {
    const appCss = readFileSync(join(repoRoot, 'apps/web/src/index.css'), 'utf8')
    const variant = /@custom-variant dark \(([^;]+)\);/.exec(appCss)?.[1] ?? ''
    const lightSchemes = [...new Set([...variant.matchAll(/\.(scheme-[\w-]+) \*/g)].map((match) => match[1]!))]
    expect(lightSchemes).toContain('scheme-paper')
    const violations = cssFiles.flatMap((file) => checkDarkSelectorsSpareLightPaper(formatRel(pkgRoot, file), readFileSync(file, 'utf8'), lightSchemes))
    expect(violations).toEqual([])

    const check = (css: string) => checkDarkSelectorsSpareLightPaper('src/demo.css', css, lightSchemes)
    expect(check('.dark [data-book="demo/a"] { --eb-paper: #000; }')).toHaveLength(1)
    expect(check(':where(.dark [data-ebook-root]) { --eb-paper: #000; }')).toHaveLength(1)
    expect(check('.dark [data-book="demo/a"]:not(:where(.scheme-paper *)) img { opacity: 0.9; }')).toHaveLength(1)
    expect(check(`.dark [data-book="demo/a"] img${LIGHT_PAPER_EXCLUSION} { opacity: 0.9; }`)).toHaveLength(1)
    expect(check('@media (prefers-color-scheme: dark) { [data-book="demo/a"] { --eb-paper: #000; } }')).toHaveLength(1)
    expect(check(`.dark [data-ebook-root][data-book="demo/a"][data-chapter-accent="secondary"]${LIGHT_PAPER_EXCLUSION} img { opacity: 0.9; }`)).toEqual([])
    expect(check(`:where(.dark [data-ebook-root]${LIGHT_PAPER_EXCLUSION}) { --eb-paper: #000; }`)).toEqual([])
  })

  it('locks EbookTemplateKit root keys and requires all 6 strategies on every registered volume and fallbackReadingKit', async () => {
    const ALLOWED_KIT_KEYS = new Set(['coreKit', 'optionalCapabilities', 'strategies'])
    const REQUIRED_STRATEGIES = ['pageLayout', 'chart', 'question', 'exerciseBehavior', 'writeSurface', 'audioTrigger'] as const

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

  it('follows every import of src/: no computed import(), no import.meta.glob, no @import that leaves its folder', () => {
    const code = (source: string) => checkImportsCanBeFollowed('src/series/demo/ui/a.tsx', source)
    expect(code("import { a } from './a.ts'\nexport const lazy = () => import('./b.ts')\nexport type Node = import('react').ReactNode\n")).toEqual([])
    expect(code('// import(name) and import.meta.glob are named in a comment only\nexport const a = 1\n')).toEqual([])
    expect(code('export const lazy = (name: string) => import(`./${name}.ts`)\n')).toEqual([expect.stringContaining('has an import() whose target is not one plain string')])
    expect(code("export const lazy = (name: string) => import('./' + name)\n")).toHaveLength(1)
    expect(code('export const kit = await import(`../kit.tsx`)\n')).toHaveLength(1)
    expect(code("export const parts = import.meta.glob('./*.tsx', { eager: true })\n")).toEqual([expect.stringContaining('uses import.meta.glob')])

    const css = (source: string) => checkImportsCanBeFollowed('src/series/demo/styles/series.css', source)
    expect(css("@import './page.css';\n@import \"./blocks.css\";\n/* @import '../../other/styles/series.css'; */\n.demo-a { color: red; }\n")).toEqual([])
    expect(css("@import '../../other/styles/series.css';\n")).toEqual([expect.stringContaining("has @import '../../other/styles/series.css'")])
    expect(css("@import url('./page.css');\n")).toHaveLength(1)
    expect(css("@import './sub/page.css';\n")).toHaveLength(1)
    expect(css("@import '@fontsource/hi-melody/400.css';\n")).toHaveLength(1)

    const violations = walk(srcRoot)
      .filter((file) => CODE_EXT.has(extname(file)) || extname(file) === '.css')
      .flatMap((file) => checkImportsCanBeFollowed(formatRel(pkgRoot, file), readFileSync(file, 'utf8')))
    expect(violations).toEqual([])
  })
})
