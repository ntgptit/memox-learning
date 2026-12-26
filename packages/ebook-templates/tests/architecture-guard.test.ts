import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { fallbackReadingKit } from '../src/core/kit/reading/index.tsx'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'
import {
  checkAppearanceInterpretationAst,
  checkBookCssDomCoupling,
  checkCorePrivateTokens,
  checkImportsCanBeFollowed,
  checkSeriesNoChildPropsAccessAst,
  checkStrategyBooleanMembersAst,
  collectPrivateStyleTokens,
  extractSpecifiers,
} from './architecture-guard-checks.ts'
import { checkBookCssCoreSpecificityTies, checkDarkSelectorsSpareLightPaper, LIGHT_PAPER_EXCLUSION } from './architecture-guard-css.ts'
import { checkVolumeCssScoping } from './architecture-guard-scan.ts'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(pkgRoot, '../..')
const srcRoot = join(pkgRoot, 'src')

/**
 * The checks of ADR-0011, each on samples, and the one check that needs the modules loaded (the keys of every kit).
 * The whole tree is judged by the guard command (tests/series-conformance-cli.ts, in `lint` of the package), not here.
 */
describe('@memox/ebook-templates architecture & dependency guard (WBS-EBK-FND-01)', () => {
  it('requires every volume stylesheet selector to be scoped under [data-book="<templateKey>"]', () => {
    expect(checkVolumeCssScoping('src/volumes/korean-general/book-1/styles/palette.css', '.header { color: red; }')).toHaveLength(1)
    expect(checkVolumeCssScoping('src/volumes/korean-general/book-1/styles/palette.css', '[data-book="korean-general/book-1"] .header { color: red; }')).toEqual([])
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

  it('forbids :has(> div) and DOM-coupled child tag selectors in series and volume CSS (G-e)', () => {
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
    const books = { series: ['korean-grammar-in-use', 'sejong'], prefixes: ['kgiu-', 'sj-'] }
    const privateTokens = collectPrivateStyleTokens([], ['[data-ebook-root][data-book^="sejong/"] [data-sj-page="vocab"] .topic-tab { color: red; }'], books)
    expect(checkCorePrivateTokens('src/core/blocks/fake.tsx', '<div className="topic-tab" />', privateTokens, books)).toHaveLength(1)
    expect(checkCorePrivateTokens('src/core/blocks/fake.tsx', '<div className="topic-tabs eb-topic-tab" />', privateTokens, books)).toEqual([])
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
    expect(check("if (key.startsWith('yonsei/')) return null")).toEqual(['src/core/blocks/fake.tsx:1: series literal "yonsei/"'])
    expect(check('if (key.startsWith(`korean-general/`)) return null')).toEqual(['src/core/blocks/fake.tsx:1: series literal "korean-general/"'])
    expect(check('.eb-page[data-book^="yonsei/"] { color: red; }')).toEqual(['src/core/blocks/fake.tsx:1: series literal "yonsei/"'])
    expect(check("if (key.startsWith('yonsei-extra/')) return null")).toEqual([])
    expect(check("const font = new URL('../fonts/yonsei/regular.woff2', import.meta.url)")).toEqual([])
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

  it('forbids boolean members on *Strategy and strategy *Options types including aliases and disguised toggles (G-d / UO2-50)', () => {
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
    const lightSchemes = ['scheme-paper', 'scheme-sepia']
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
  })

  it('follows every import of src/: a relative import names its file, extension and all, never a folder', () => {
    const code = (source: string) => checkImportsCanBeFollowed('src/series/demo/ui/a.tsx', source)
    expect(code("import { a } from './a.ts'\nimport './a.css'\nimport font from './a.woff2?url'\nimport { useMemo } from 'react'\nimport { b } from '@scope/pkg/sub'\n")).toEqual([])
    expect(code("import { kit } from '../../other'\n")).toEqual([expect.stringContaining('imports "../../other", which names no file')])
    expect(code("import '../../other/'\n")).toHaveLength(1)
    expect(code("import { a } from './a'\n")).toHaveLength(1)
    expect(code("export * from '..'\n")).toHaveLength(1)
    expect(code("export { a } from '.'\n")).toHaveLength(1)
    expect(code("export const lazy = () => import('../../../volumes/demo/v1')\n")).toHaveLength(1)
    expect(code("// import { a } from './a' is named in a comment only\nexport const a = 1\n")).toEqual([])
  })
})
