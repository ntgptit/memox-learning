import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { collectArchitectureGuard } from './architecture-guard-scan.ts'
import { pathKeyOf } from './series-conformance-compare.ts'
import { ARCHITECTURE_RULE_IDS, type ArchitectureRuleId } from './series-conformance-types.ts'

const repoRoot = resolve(import.meta.dirname, '../../..')

const CLEAN: Record<string, string> = {
  'src/core/styles/primitives.css': '[data-ebook-root] .eb-blank-input { font-size: 16px; }\n',
  'src/core/blocks/a.tsx': 'export const A = 1\n',
  'src/core/strategies/contracts.ts': 'export interface DemoStrategy { readonly id: string }\n',
  'src/series/demo/kit.tsx': "import { A } from '../../core/blocks/a.tsx'\nexport const demoSeriesKit = A\n",
  'src/series/demo/styles/series.css': '[data-ebook-root][data-book^="demo/"] .demo-card { color: var(--eb-ink); }\n',
  'src/volumes/demo/v1/index.ts': "import { demoSeriesKit } from '../../../series/demo/kit.tsx'\nexport const volume = { kit: demoSeriesKit }\n",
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
