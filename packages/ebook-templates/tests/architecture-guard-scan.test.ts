import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { checkCoreCssContainment, checkLayerImports, checkWebImportsFixtures, collectArchitectureGuard } from './architecture-guard-scan.ts'
import { pathKeyOf } from './series-conformance-compare.ts'
import { ARCHITECTURE_RULE_IDS, type ArchitectureRuleId } from './series-conformance-types.ts'

const repoRoot = resolve(import.meta.dirname, '../../..')

const CLEAN: Record<string, string> = {
  'src/core/styles/primitives.css': '[data-ebook-root] .eb-blank-input { font-size: 16px; }\n',
  'src/core/blocks/a.tsx': 'export const A = 1\n',
  'src/core/strategies/contracts.ts': 'export interface DemoStrategy { readonly id: string }\n',
  'src/series/demo/kit.tsx': "import { A } from '../../core/blocks/a.tsx'\nexport const demoSeriesKit = A\n",
  'src/series/demo/index.ts': "export { demoSeriesKit } from './kit.tsx'\n",
  'src/series/demo/styles/series.css': '[data-ebook-root][data-book^="demo/"] .demo-card { color: var(--eb-ink); }\n',
  'src/volumes/demo/v1/index.ts': "import { demoSeriesKit } from '../../../series/demo/index.ts'\nexport const volume = { kit: demoSeriesKit }\n",
  'src/volumes/demo/v1/styles/palette.css': '[data-ebook-root][data-book="demo/v1"] { --eb-ink: #111; }\n',
}

function scan(extra: Record<string, string> = {}, web: Record<string, string> = {}) {
  const files = Object.entries({ ...CLEAN, ...extra }).map(([rel, text]) => ({ rel, text }))
  return collectArchitectureGuard({
    files,
    series: ['demo'],
    prefixes: ['demo-'],
    webFiles: Object.entries(web).map(([rel, text]) => ({ rel, text })),
    lightSchemes: ['scheme-paper'],
    repoRoot,
  })
}

/** One planted fault per rule: the file it sits in, and its text. */
const FAULTS: Record<ArchitectureRuleId, { rel: string; text: string; web?: true }> = {
  'layer-imports': { rel: 'src/core/blocks/b.tsx', text: "import '../../series/demo/kit.tsx'\n" },
  'volume-css-scope': { rel: 'src/volumes/demo/v1/styles/palette.css', text: '.header { color: red; }\n' },
  'web-imports-fixtures': { rel: 'apps/web/src/features/ebooks/screens/read.tsx', text: "import { x } from '@memox/ebook-templates/dev-fixtures'\n", web: true },
  'core-css-containment': { rel: 'src/core/styles/print.css', text: '[data-ebook-root] .eb-page { content-visibility: auto; }\n' },
  'css-dom-coupling': { rel: 'src/series/demo/styles/series.css', text: '[data-ebook-root][data-book^="demo/"] .demo-card:has(> div > p) { color: red; }\n' },
  'core-names-book': { rel: 'src/core/blocks/b.tsx', text: 'export const B = () => <div className="demo-card" />\n' },
  'core-reads-appearance': { rel: 'src/core/blocks/b.tsx', text: 'export function f(block: { appearance?: string }) { return block.appearance === "speech-bubble" }\n' },
  'strategy-flags': { rel: 'src/core/strategies/b.ts', text: 'export interface OtherStrategy { readonly id: string; readonly enabled?: boolean }\n' },
  'book-reads-children': { rel: 'src/series/demo/ui/rows.tsx', text: 'export const f = (props: any) => { const rows = Children.toArray(props.rows); return isValidElement(rows[0]) ? rows[0].props : null }\n' },
  'css-specificity-tie': { rel: 'src/series/demo/styles/series.css', text: '[data-book="demo/a"] .eb-blank-input { font-size: 20px; }\n' },
  'dark-on-light-paper': { rel: 'src/series/demo/styles/series.css', text: '.dark [data-ebook-root][data-book^="demo/"] .demo-card { color: white; }\n' },
  'imports-followable': { rel: 'src/core/blocks/b.tsx', text: "export const all = import.meta.glob('./*.tsx')\n" },
  'kit-built-by-builder': { rel: 'src/series/demo/kit.tsx', text: 'export const demoSeriesKit = {} as EbookTemplateKit\n' },
  'volume-kit-from-door': { rel: 'src/volumes/demo/v1/index.ts', text: "import { demoSeriesKit } from '../../../series/demo/index.ts'\nexport const volume = { kit: { ...demoSeriesKit } }\n" },
  'core-strategy-from-kit': { rel: 'src/core/blocks/b.tsx', text: "export { demoStrategy } from '../strategies/contracts.ts'\n" },
  'grade-only-in-grading': { rel: 'src/series/demo/ui/quiz.tsx', text: "export const grade = (itemId: string, ok: boolean) => ({ itemId, status: ok ? 'correct' : 'incorrect' })\n" },
}

describe('the checks of ADR-0011 as rule ids (collectArchitectureGuard)', () => {
  it('finds nothing in a tree that keeps the rules', () => {
    const found = scan()
    expect(Object.fromEntries(Object.entries(found).filter(([, lines]) => lines.length > 0))).toEqual({})
    expect(Object.keys(found).sort()).toEqual([...ARCHITECTURE_RULE_IDS].sort())
  })

  it.each(ARCHITECTURE_RULE_IDS)('reports a fault against %s under that rule, keyed by the file it sits in', (rule) => {
    const fault = FAULTS[rule]
    const found = fault.web ? scan({}, { [fault.rel]: fault.text }) : scan({ [fault.rel]: fault.text })
    expect(found[rule].map(pathKeyOf), found[rule].join('\n')).toContain(fault.rel)
  })

  it('keys every finding by a file, never by a file and a line', () => {
    const found = scan({ 'src/core/blocks/b.tsx': 'export const B = () => <div className="demo-card" data-demo-x="1" />\n' })
    expect(found['core-names-book'].length).toBeGreaterThanOrEqual(2)
    expect(new Set(found['core-names-book'].map(pathKeyOf))).toEqual(new Set(['src/core/blocks/b.tsx']))
    expect(found['core-names-book'][0]).toMatch(/\(line 1\)$/)
  })

  it('holds a strategy of Core away from the kit, the registry and the books', () => {
    const found = scan({ 'src/core/strategies/b.ts': "import type { EbookTemplateKit } from '../kit/contract.ts'\nexport type K = EbookTemplateKit\n" })
    expect(found['layer-imports']).toHaveLength(1)
    expect(found['layer-imports'][0]).toContain('core/strategies must not import core/kit')
  })
})

describe('layer-imports, one direction at a time', () => {
  const VOLUME = 'src/volumes/demo/v1/index.ts'
  it.each([
    ['Core imports a series', 'src/core/blocks/a.tsx', "import { x } from '../../series/demo/kit.tsx'", 'core must not statically import series'],
    ['Core imports a volume', 'src/core/blocks/a.tsx', "export { x } from '../../volumes/demo/v1/index.ts'", 'core must not statically import volume'],
    ['Core imports the registry', 'src/core/kit/a.ts', "import { x } from '../../volumes/registry.ts'", 'core must not statically import registry'],
    ['the schema imports React', 'src/core/schema/a.ts', "import { useMemo } from 'react'", './schema must be pure TypeScript'],
    ['a strategy of Core loads a series lazily', 'src/core/strategies/a.ts', "export const lazy = () => import('../../series/demo/kit.tsx')", 'core/strategies must not import series'],
    ['a series imports another series', 'src/series/demo/kit.tsx', "import { x } from '../other/kit.tsx'", 'cross-series import "demo" -> "other"'],
    ['a series imports a volume', 'src/series/demo/kit.tsx', "import { x } from '../../volumes/demo/v1/index.ts'", 'series must not import volume'],
    ['a series imports the registry', 'src/series/demo/kit.tsx', "import { x } from '../../volumes/registry.ts'", 'series must not import registry'],
    ['a volume imports another volume', VOLUME, "import { x } from '../v2/index.ts'", 'cross-volume import "demo/v1" -> "demo/v2"'],
    ['a volume imports the registry', VOLUME, "import { x } from '../../registry.ts'", 'volume must not import registry'],
    ['Core imports a volume by its folder', 'src/core/kit/a.ts', "import '../../volumes/demo/v1'", 'core must not statically import volume'],
    ['Core imports a series by its folder', 'src/core/blocks/a.tsx', "import { x } from '../../series/demo'", 'core must not statically import series'],
    ['a series imports another series by its folder', 'src/series/demo/ui/a.tsx', "import { x } from '../../other'", 'cross-series import "demo" -> "other"'],
    ['a series imports a volume by its folder', 'src/series/demo/kit.tsx', "import { x } from '../../volumes/demo/v1/'", 'series must not import volume'],
    ['a volume imports another volume by its folder', VOLUME, "import { x } from '../v2'", 'cross-volume import "demo/v1" -> "demo/v2"'],
    ['the package imports the app', 'src/core/blocks/a.tsx', "import { x } from '@/shared/lib/utils'", 'forbidden dependency'],
    ['the package imports the database client', 'src/series/demo/kit.tsx', "import { x } from '@supabase/supabase-js'", 'forbidden dependency'],
    ['src/ imports a fixture', 'src/core/blocks/a.tsx', "import { x } from '../../../fixtures/demo.ts'", 'production src/ must not import'],
    ['src/ imports a test', 'src/core/blocks/a.tsx', "import { x } from '../../../tests/helper.ts'", 'production src/ must not import'],
    ['src/ leaves the package', 'src/core/blocks/a.tsx', "import { x } from '../../../../web/src/main.tsx'", 'must not escape package root'],
    ['the ./schema door loads a kit', 'src/schema.ts', "import './series/demo/kit.tsx'", 'the ./schema door loads the registry and re-exports core/schema, nothing else'],
    ['the ./schema door loads a volume', 'src/schema.ts', "import './volumes/demo/v1/index.ts'", 'the ./schema door loads the registry and re-exports core/schema, nothing else'],
    ['the ./schema door re-exports the renderer', 'src/schema.ts', "export * from './core/renderer/index.ts'", 'the ./schema door loads the registry and re-exports core/schema, nothing else'],
    ['the ./schema door loads the registry only when asked', 'src/schema.ts', "export const load = () => import('./volumes/registry.ts')", 'the ./schema door loads the registry and re-exports core/schema, nothing else'],
    ['the ./schema door imports a package', 'src/schema.ts', "import { useMemo } from 'react'", 'the ./schema door loads the registry and re-exports core/schema, nothing else'],
    ['Core takes the schema from the door', 'src/core/blocks/a.tsx', "import { x } from '../../schema.ts'", 'nothing inside src/ imports the ./schema door'],
    ['a series takes the schema from the door', 'src/series/demo/blocks/a.schema.ts', "import { x } from '../../../schema.ts'", 'nothing inside src/ imports the ./schema door'],
    ['the registry takes the schema from the door', 'src/volumes/registry.ts', "import { x } from '../schema.ts'", 'nothing inside src/ imports the ./schema door'],
  ])('%s', (_what, rel, source, message) => {
    const found = checkLayerImports(rel, `${source}\n`)
    expect(found.join('\n')).toContain(message)
    expect(found.every((line) => line.startsWith(`${rel}: `))).toBe(true)
  })

  it('lets every layer import what lies under it, and Core load a volume lazily', () => {
    expect(checkLayerImports('src/core/blocks/a.tsx', "import { b } from './b.tsx'\nimport { useMemo } from 'react'\nexport const lazy = () => import('../../volumes/demo/v1/index.ts')\n")).toEqual([])
    expect(checkLayerImports('src/series/demo/kit.tsx', "import { defineEbookKit } from '../../core/kit/builder.ts'\nimport { Frame } from './ui/frame.tsx'\n")).toEqual([])
    expect(checkLayerImports('src/volumes/demo/v1/index.ts', "import { demoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n")).toEqual([])
    expect(checkLayerImports('src/volumes/registry.ts', "import { manifest } from './demo/v1/manifest.ts'\nexport const load = () => import('./demo/v1/index.ts')\n")).toEqual([])
    expect(checkLayerImports('src/schema.ts', "import './volumes/registry.ts'\n\nexport * from './core/schema/index.ts'\n")).toEqual([])
  })
})

describe('the two smallest checks', () => {
  it('keeps paint containment and content-visibility out of the shared stylesheets of Core', () => {
    expect(checkCoreCssContainment('src/core/styles/a.css', '.eb-page { content-visibility: auto; }')).toHaveLength(1)
    expect(checkCoreCssContainment('src/core/styles/a.css', '.eb-page { contain: layout paint; }')).toHaveLength(1)
    expect(checkCoreCssContainment('src/core/styles/a.css', '.eb-page { contain: strict; }')).toHaveLength(1)
    expect(checkCoreCssContainment('src/core/styles/a.css', '/* content-visibility: auto */ .eb-page { contain: layout; }')).toEqual([])
  })

  it('keeps the fixtures of the package out of the production code of the app, tests and dev pages aside', () => {
    const source = "import { demo } from '@memox/ebook-templates/fixtures'\n"
    expect(checkWebImportsFixtures('apps/web/src/features/ebooks/screens/read.tsx', source)).toHaveLength(1)
    expect(checkWebImportsFixtures('apps/web/src/features/ebooks/screens/read.test.tsx', source)).toEqual([])
    expect(checkWebImportsFixtures('apps/web/src/app/dev/ebook-lab.tsx', source)).toEqual([])
    expect(checkWebImportsFixtures('apps/web/src/features/ebooks/screens/read.tsx', "import { x } from '@memox/ebook-templates'\n")).toEqual([])
  })
})
