import { posix } from 'node:path'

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
import { checkBookCssCoreSpecificityTies, checkDarkSelectorsSpareLightPaper, splitTopLevelSelectors } from './architecture-guard-css.ts'
import { GRADING_FILE, checkCoreStrategySource, checkGradeMinting, checkKitCasts, checkVolumeKit, gradeStatusesOf } from './architecture-guard-patterns.ts'
import { ARCHITECTURE_RULE_IDS, type ArchitectureRuleId } from './series-conformance-types.ts'

export interface GuardSource {
  /** Path from the root of the package (`src/...`), or from the root of the repository for a file of the web app. */
  readonly rel: string
  readonly text: string
}

export interface ArchitectureGuardInput {
  /** Every file under src/ of the package. */
  readonly files: readonly GuardSource[]
  /** The folders of src/volumes/. */
  readonly series: readonly string[]
  /** The class prefixes of the series (series-conformance.json). */
  readonly prefixes: readonly string[]
  /** The sources of apps/web/src, for the one rule that looks there. */
  readonly webFiles: readonly GuardSource[]
  /** The schemes the app keeps light under its dark variant (apps/web/src/index.css). */
  readonly lightSchemes: readonly string[]
  /** Where node_modules of the checkout are: the AST checks load the TypeScript compiler from there. */
  readonly repoRoot: string
}

const CODE_RE = /\.(?:tsx?|jsx?|mjs|cjs)$/
const FORBIDDEN_PACKAGES = [/^@supabase\//, /^@powersync\//, /^@tanstack\//, /^@\/|^apps\/web/]
const READING_KIT = 'src/core/kit/reading/index.tsx'
const READING_KIT_APPEARANCES = new Set(['prose', 'formula'])
const PRIMITIVES_CSS = 'src/core/styles/primitives.css'

type Layer = { layer: 'core-schema' | 'core' | 'series' | 'volume' | 'registry' | 'schema-door' | 'other'; key?: string }

/** The `./schema` door of the package: it registers the custom blocks of every series by loading the registry, and re-exports the schema of Core. */
const SCHEMA_DOOR = 'src/schema.ts'
const SCHEMA_DOOR_LOADS: ReadonlySet<string> = new Set(['src/volumes/registry.ts', 'src/core/schema/index.ts'])
const SCHEMA_DOOR_RULE = 'the ./schema door loads the registry and re-exports core/schema, nothing else'

function layerOf(rel: string): Layer {
  if (rel === SCHEMA_DOOR) return { layer: 'schema-door' }
  if (rel.startsWith('src/core/schema/')) return { layer: 'core-schema' }
  if (rel.startsWith('src/core/')) return { layer: 'core' }
  if (rel === 'src/volumes/registry.ts') return { layer: 'registry' }
  const series = /^src\/series\/([^/]+)(?:\/|$)/.exec(rel)
  if (series) return { layer: 'series', key: series[1] }
  const volume = /^src\/volumes\/([^/]+\/[^/]+)(?:\/|$)/.exec(rel)
  if (volume) return { layer: 'volume', key: volume[1] }
  return { layer: 'other' }
}

/** `path:12: message` becomes `path: message (line 12)`: a finding is counted by file, and a line that moves is not a new finding. */
function byFile(message: string): string {
  const match = /^([^:\s]+):(\d+): (.*)$/s.exec(message)
  return match ? `${match[1]!}: ${match[3]!} (line ${match[2]!})` : message
}

export function checkLayerImports(rel: string, source: string): string[] {
  const from = layerOf(rel)
  const violations: string[] = []
  for (const { specifier, dynamic } of extractSpecifiers(source)) {
    if (FORBIDDEN_PACKAGES.some((forbidden) => forbidden.test(specifier))) violations.push(`${rel}: forbidden dependency "${specifier}"`)
    if (from.layer === 'core-schema' && /^(?:react|react-dom)(?:\/|$)/.test(specifier)) violations.push(`${rel}: ./schema must be pure TypeScript with no React import ("${specifier}")`)
    if (!specifier.startsWith('.')) {
      if (from.layer === 'schema-door') violations.push(`${rel}: ${SCHEMA_DOOR_RULE} ("${specifier}")`)
      continue
    }
    const target = posix.normalize(posix.join(posix.dirname(rel), specifier))
    if (from.layer === 'schema-door' && (dynamic || !SCHEMA_DOOR_LOADS.has(target))) violations.push(`${rel}: ${SCHEMA_DOOR_RULE} ("${specifier}")`)
    if (target === SCHEMA_DOOR) violations.push(`${rel}: nothing inside src/ imports the ./schema door ("${specifier}"); a file of the package takes the schema from core/schema/index.ts`)
    if (target.startsWith('fixtures/') || target.startsWith('tests/')) violations.push(`${rel}: production src/ must not import "${specifier}" (${target})`)
    if (target.startsWith('..')) violations.push(`${rel}: package src/ must not escape package root ("${specifier}")`)
    const to = layerOf(target)
    const toBook = to.layer === 'registry' || to.layer === 'volume' || to.layer === 'series'
    if ((from.layer === 'core' || from.layer === 'core-schema') && !dynamic && toBook) violations.push(`${rel}: core must not statically import ${to.layer} ("${specifier}")`)
    if (rel.startsWith('src/core/strategies/')) {
      if (toBook && dynamic) violations.push(`${rel}: core/strategies must not import ${to.layer} ("${specifier}")`)
      if (target.startsWith('src/core/kit/')) violations.push(`${rel}: core/strategies must not import core/kit ("${specifier}"), it breaks ESM cycle isolation`)
    }
    if (from.layer === 'series') {
      if (to.layer === 'volume' || to.layer === 'registry') violations.push(`${rel}: series must not import ${to.layer} ("${specifier}")`)
      if (to.layer === 'series' && to.key !== from.key) violations.push(`${rel}: cross-series import "${from.key ?? ''}" -> "${to.key ?? ''}"`)
    }
    if (from.layer === 'volume') {
      if (to.layer === 'volume' && to.key !== from.key) violations.push(`${rel}: cross-volume import "${from.key ?? ''}" -> "${to.key ?? ''}"`)
      if (to.layer === 'registry') violations.push(`${rel}: volume must not import registry ("${specifier}")`)
    }
  }
  return violations
}

export function checkVolumeCssScoping(rel: string, css: string): string[] {
  const volume = /^src\/volumes\/([^/]+\/[^/]+)\//.exec(rel)
  if (!volume) return []
  const expected = `[data-book="${volume[1]!}"]`
  const violations: string[] = []
  for (const match of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@][^{}]*)\{/g)) {
    const group = (match[1] ?? '').trim()
    if (group.length === 0 || group.startsWith('from') || group.startsWith('to') || /^\d+%$/.test(group)) continue
    for (const selector of splitTopLevelSelectors(group)) {
      const trimmed = selector.trim()
      if (trimmed.length > 0 && !trimmed.includes(expected)) violations.push(`${rel}: selector "${trimmed}" must be scoped under ${expected}`)
    }
  }
  return violations
}

export function checkCoreCssContainment(rel: string, css: string): string[] {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const violations: string[] = []
  if (/\bcontent-visibility\s*:/i.test(stripped)) violations.push(`${rel}: shared Core CSS must not set content-visibility (volumes opt in under [data-book=...])`)
  if (/\bcontain\s*:\s*[^;]*\b(?:paint|strict|content)\b/i.test(stripped)) violations.push(`${rel}: shared Core CSS must not set paint/strict/content containment (volumes opt in under [data-book=...])`)
  return violations
}

/** The files of apps/web/src the fixtures rule reads: production code, so no test and nothing of the dev pages. */
export function isWebProductionSource(rel: string): boolean {
  return CODE_RE.test(rel) && !/\.test\.tsx?$/.test(rel) && !/\/dev[/._]/.test(rel)
}

export function checkWebImportsFixtures(rel: string, source: string): string[] {
  if (!isWebProductionSource(rel)) return []
  return source.includes('ebook-templates/fixtures') || source.includes('ebook-templates/dev-fixtures') ? [`${rel}: imports ebook-templates fixtures in production code`] : []
}

const textIds = new Map<string, number>()
/** A short name for a text, the same for two files with the same content. */
function idOf(text: string): number {
  let id = textIds.get(text)
  if (id === undefined) {
    id = textIds.size
    textIds.set(text, id)
  }
  return id
}

const answers = new Map<string, readonly string[]>()
/**
 * The findings of one check on one file, computed once in a run: the tree of main the guard also reads is mostly the files of
 * this tree. `inputs` are the texts the answer depends on (the file, and whatever else the check reads).
 */
function once(check: string, rel: string, inputs: readonly string[], compute: () => string[]): readonly string[] {
  const key = `${check}\n${rel}\n${inputs.map(idOf).join(',')}`
  let found = answers.get(key)
  if (found === undefined) {
    found = compute().map(byFile)
    answers.set(key, found)
  }
  return found
}

/** Every whole-tree check of ADR-0011, by rule. No allowance is applied here: the baseline and the comparison with main decide what is new. */
export function collectArchitectureGuard(input: ArchitectureGuardInput): Record<ArchitectureRuleId, string[]> {
  const found = Object.fromEntries(ARCHITECTURE_RULE_IDS.map((rule) => [rule, [] as string[]])) as Record<ArchitectureRuleId, string[]>
  const add = (rule: ArchitectureRuleId, file: GuardSource, compute: () => string[], ...alsoReads: string[]) => found[rule].push(...once(rule, file.rel, [file.text, ...alsoReads], compute))
  const isCode = (file: GuardSource) => CODE_RE.test(file.rel)
  const isCss = (file: GuardSource) => file.rel.endsWith('.css')
  const inCore = (file: GuardSource) => file.rel.startsWith('src/core/')
  const inBook = (file: GuardSource) => file.rel.startsWith('src/series/') || file.rel.startsWith('src/volumes/')
  const books = { series: [...input.series], prefixes: [...input.prefixes] }
  const privateTokens = collectPrivateStyleTokens(
    input.files.filter((file) => isCss(file) && file.rel.startsWith('src/core/styles/')).map((file) => file.text),
    input.files.filter((file) => isCss(file) && inBook(file)).map((file) => file.text),
    books,
  )
  const primitives = input.files.find((file) => file.rel === PRIMITIVES_CSS)?.text ?? ''
  const schemes = input.lightSchemes.join(' ')
  const names = JSON.stringify([[...privateTokens.classes].sort(), [...privateTokens.dataAttrs].sort(), books])

  const grading = input.files.find((file) => file.rel === GRADING_FILE)?.text
  const statuses = gradeStatusesOf(grading ?? '')
  if (grading !== undefined && statuses.length === 0) found['grade-only-in-grading'].push(`${GRADING_FILE}: the statuses of EbookItemGradeStatus could not be read; the rule is checked against them`)

  for (const file of input.files) {
    if (isCode(file)) {
      add('layer-imports', file, () => checkLayerImports(file.rel, file.text))
      add('kit-built-by-builder', file, () => checkKitCasts(input.repoRoot, file.rel, file.text))
      add('volume-kit-from-door', file, () => checkVolumeKit(input.repoRoot, file.rel, file.text))
      add('core-strategy-from-kit', file, () => checkCoreStrategySource(input.repoRoot, file.rel, file.text))
      add('grade-only-in-grading', file, () => checkGradeMinting(input.repoRoot, file.rel, file.text, statuses), statuses.join(' '))
    }
    if (isCode(file) || isCss(file)) add('imports-followable', file, () => checkImportsCanBeFollowed(file.rel, file.text))
    if (isCss(file)) {
      add('volume-css-scope', file, () => checkVolumeCssScoping(file.rel, file.text))
      add('dark-on-light-paper', file, () => checkDarkSelectorsSpareLightPaper(file.rel, file.text, input.lightSchemes), schemes)
      if (file.rel.startsWith('src/core/styles/')) add('core-css-containment', file, () => checkCoreCssContainment(file.rel, file.text))
      if (inBook(file)) {
        add('css-dom-coupling', file, () => checkBookCssDomCoupling(file.rel, file.text))
        add('css-specificity-tie', file, () => checkBookCssCoreSpecificityTies(primitives, file.rel, file.text), primitives)
      }
    }
    if (inCore(file) && (isCode(file) || isCss(file))) add('core-names-book', file, () => checkCorePrivateTokens(file.rel, file.text, privateTokens, books), names)
    if (inCore(file) && isCode(file)) {
      const options = file.rel === READING_KIT ? { allowedStringValues: READING_KIT_APPEARANCES } : undefined
      add('core-reads-appearance', file, () => checkAppearanceInterpretationAst(input.repoRoot, file.rel, file.text, options))
      add('strategy-flags', file, () => checkStrategyBooleanMembersAst(input.repoRoot, file.rel, file.text))
    }
    if (inBook(file) && isCode(file)) add('book-reads-children', file, () => checkSeriesNoChildPropsAccessAst(input.repoRoot, file.rel, file.text))
  }
  for (const file of input.webFiles) add('web-imports-fixtures', file, () => checkWebImportsFixtures(file.rel, file.text))
  return found
}
