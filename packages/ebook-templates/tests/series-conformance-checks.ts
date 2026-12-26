import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'

import { extractSpecifiers } from './architecture-guard-checks.ts'
import { splitTopLevelSelectors } from './architecture-guard-css.ts'

export const SERIES_RULE_IDS = [
  'volume-files',
  'volume-css-tokens-only',
  'volume-imports',
  'volume-token-table',
  'naming-prefix',
  'series-targets-one-volume',
] as const

export type SeriesRuleId = (typeof SERIES_RULE_IDS)[number]
export type SeriesViolations = Record<SeriesRuleId, string[]>

export interface SeriesException {
  readonly rule: string
  readonly path: string
  readonly adr: string
  readonly reason: string
}

export interface SeriesConformanceConfig {
  readonly classPrefix: Readonly<Record<string, string>>
  readonly exceptions: readonly SeriesException[]
  readonly baseline: Record<SeriesRuleId, Record<string, number>>
}

export const VOLUME_FILES: readonly string[] = ['index.ts', 'manifest.ts', 'styles/palette.css']
export const CORE_PREFIX = 'eb-'

const CODE_RE = /\.(?:tsx?|jsx?|mjs|cjs)$/
const SHARED_CLASSES = new Set(['dark', 'sr-only'])
const SHARED_CLASS_PREFIXES = ['scheme-']
const GROUPING_AT_RULES = new Set(['@media', '@supports', '@container', '@layer'])
const MIN_REASON_LENGTH = 20

interface VolumeRef {
  readonly series: string
  readonly volume: string
  readonly inner: string
}

function volumeRef(rel: string): VolumeRef | null {
  const match = /^src\/volumes\/([^/]+)\/([^/]+)\/(.+)$/.exec(rel)
  return match ? { series: match[1]!, volume: match[2]!, inner: match[3]! } : null
}

interface CssDeclaration {
  readonly prop: string
  readonly value: string
}

interface CssBlock {
  readonly selector: string
  readonly declarations: readonly CssDeclaration[]
}

interface ParsedCss {
  readonly blocks: readonly CssBlock[]
  readonly atRules: readonly string[]
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function matchingBrace(text: string, open: number): number {
  let depth = 1
  let quote = ''
  for (let i = open + 1; i < text.length; i += 1) {
    const ch = text[i]!
    if (quote !== '') {
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
    else if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return text.length
}

function nestedSelector(parent: string, header: string): string {
  if (parent === '') return header
  return header.includes('&') ? header.replaceAll('&', parent) : `${parent} ${header}`
}

/** Declarations (custom properties included) of every rule, with nested rules and grouping at-rules opened. */
export function parseCss(css: string): ParsedCss {
  const blocks: CssBlock[] = []
  const atRules: string[] = []

  const walk = (text: string, selector: string) => {
    const declarations: CssDeclaration[] = []
    let chunk = ''
    let quote = ''
    let parens = 0
    const endDeclaration = () => {
      const colon = chunk.indexOf(':')
      if (colon > 0) declarations.push({ prop: chunk.slice(0, colon).trim(), value: chunk.slice(colon + 1).trim() })
      chunk = ''
    }
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i]!
      if (quote !== '') {
        chunk += ch
        if (ch === quote) quote = ''
        continue
      }
      if (ch === '"' || ch === "'") quote = ch
      else if (ch === '(') parens += 1
      else if (ch === ')') parens -= 1
      if (parens > 0 || (ch !== ';' && ch !== '{')) {
        chunk += ch
        continue
      }
      const header = chunk.trim()
      if (ch === ';') {
        if (header.startsWith('@')) atRules.push(header.split(/\s/)[0]!)
        else endDeclaration()
        chunk = ''
        continue
      }
      const close = matchingBrace(text, i)
      const body = text.slice(i + 1, close)
      chunk = ''
      i = close
      if (!header.startsWith('@')) {
        walk(body, nestedSelector(selector, header))
        continue
      }
      const name = header.split(/[\s(]/)[0]!
      atRules.push(name)
      if (GROUPING_AT_RULES.has(name)) walk(body, selector)
    }
    endDeclaration()
    if (selector !== '') blocks.push({ selector, declarations })
  }

  walk(stripCssComments(css), '')
  return { blocks, atRules }
}

export function checkVolumeFile(rel: string): string[] {
  const loose = /^src\/volumes\/([^/]+)\/[^/]+$/.exec(rel)
  if (loose) return [`${rel}: src/volumes/${loose[1]!}/ holds volume folders only; what its volumes share lives in src/series/${loose[1]!}/`]
  const ref = volumeRef(rel)
  if (ref === null || VOLUME_FILES.includes(ref.inner)) return []
  return [`${rel}: a volume of a multi-volume series holds only ${VOLUME_FILES.join(', ')}; move this into src/series/${ref.series}/`]
}

export function checkVolumeCssTokensOnly(rel: string, css: string): string[] {
  const { blocks, atRules } = parseCss(css)
  const violations = atRules
    .filter((name) => !GROUPING_AT_RULES.has(name))
    .map((name) => `${rel}: ${name} does not belong in a volume stylesheet; fonts, animations and imports live in the series`)
  for (const block of blocks) {
    for (const { prop } of block.declarations) {
      if (prop.startsWith('--')) continue
      violations.push(`${rel}: "${block.selector}" sets ${prop}; a volume stylesheet only assigns tokens (--name: value)`)
    }
  }
  return violations
}

const CORE_SCHEMA_DIR = 'src/core/schema/'
/** An arrow, `function name(`, `function (`, `class Name {`, `class Name extends`. */
const DEFINITION_RE = /=>|\bfunction\s*\*?\s*[\w$]*\s*\(|\bclass\s+[\w$]+\s*(?:extends\b|\{)|\bclass\s*\{/g

export function checkVolumeImports(rel: string, source: string): string[] {
  const ref = volumeRef(rel)
  if (ref === null) return []
  const allowed = ['src/core/', `src/series/${ref.series}/`, `src/volumes/${ref.series}/${ref.volume}/`]
  const violations: string[] = []
  for (const { specifier } of extractSpecifiers(source)) {
    if (!specifier.startsWith('.')) {
      violations.push(`${rel}: imports "${specifier}"; packages (fonts, React, zod) are imported in src/series/${ref.series}/, not in a volume`)
      continue
    }
    const target = posix.normalize(posix.join(posix.dirname(rel), specifier))
    if (allowed.some((prefix) => target.startsWith(prefix))) continue
    violations.push(`${rel}: imports "${specifier}" (${target}); a volume imports only Core, its own series and its own files`)
  }
  for (const match of source.matchAll(/(?:import|export)\s+(type\s+)?(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
    const target = posix.normalize(posix.join(posix.dirname(rel), match[2]!))
    if (!VOLUME_FILES.includes(ref.inner) || match[1] !== undefined || !target.startsWith('src/core/') || target.startsWith(CORE_SCHEMA_DIR)) continue
    violations.push(`${rel}: takes a value from Core ("${match[2]!}"); a volume takes its kit from src/series/${ref.series}/, and from Core only types and the constants of ${CORE_SCHEMA_DIR}`)
  }
  for (const match of source.matchAll(/\b(defineEbookKit|extendEbookKit)\s*\(/g)) {
    violations.push(`${rel}: calls ${match[1]}; the kit of a multi-volume series is built in src/series/${ref.series}/`)
  }
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
  const defined = [...new Set((withoutComments.match(DEFINITION_RE) ?? []).map((found) => found.replace(/[\s({].*$/s, '')))]
  if (VOLUME_FILES.includes(ref.inner) && defined.length > 0) {
    violations.push(`${rel}: defines a function or a component (${defined.join(', ')}); volume code only declares the volume, drawing and behaviour live in src/series/${ref.series}/`)
  }
  return violations
}

const TOKEN_DEFINITION_RE = /(--[\w-]+)['"]?\s*[:\]]/g
const TOKEN_READ_RE = /var\(\s*(--[\w-]+)\s*([,)])/g

export interface VolumeTokenTableInput {
  /** The path the violations are reported under. */
  readonly pathKey: string
  readonly volumeCss: string
  /** CSS and code of Core and of the series of this volume. */
  readonly sharedSources: readonly string[]
  /** Prefixes (without the two dashes) of the tokens a volume answers for: Core's and the series'. */
  readonly tokenPrefixes: readonly string[]
}

export function checkVolumeTokenTable({ pathKey, volumeCss, sharedSources, tokenPrefixes }: VolumeTokenTableInput): string[] {
  const own = new Set(parseCss(volumeCss).blocks.flatMap((block) => block.declarations.map((d) => d.prop).filter((prop) => prop.startsWith('--'))))
  const ownReads = new Set([...stripCssComments(volumeCss).matchAll(TOKEN_READ_RE)].map((m) => m[1]!))
  const sharedDefined = new Set<string>()
  const sharedReads = new Set<string>()
  const sharedNeeds = new Set<string>()
  for (const source of sharedSources) {
    const text = stripCssComments(source)
    for (const m of text.matchAll(TOKEN_DEFINITION_RE)) sharedDefined.add(m[1]!)
    for (const m of text.matchAll(TOKEN_READ_RE)) {
      sharedReads.add(m[1]!)
      if (m[2] === ')') sharedNeeds.add(m[1]!)
    }
  }
  const answersFor = (token: string) => tokenPrefixes.some((prefix) => token.startsWith(`--${prefix}`))
  const extra = [...own].filter((token) => !sharedReads.has(token) && !sharedDefined.has(token) && !ownReads.has(token)).sort()
  const missing = [...sharedNeeds].filter((token) => answersFor(token) && !sharedDefined.has(token) && !own.has(token)).sort()
  return [
    ...extra.map((token) => `${pathKey}: sets ${token}, which neither Core nor the series declares or reads`),
    ...missing.map((token) => `${pathKey}: lacks ${token}, which Core or the series reads without a fallback`),
  ]
}

function selectorsOf(css: string): string[] {
  return parseCss(css).blocks.flatMap((block) => splitTopLevelSelectors(block.selector))
}

/** The classes a stylesheet selects that neither `prefix` nor Core names. */
function foreignClasses(css: string, prefix: string): string[] {
  const classes = new Set<string>()
  for (const block of parseCss(css).blocks) {
    const selector = block.selector.replace(/"[^"]*"|'[^']*'/g, '')
    for (const match of selector.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) classes.add(match[1]!)
  }
  const sharedClass = (name: string) => SHARED_CLASSES.has(name) || SHARED_CLASS_PREFIXES.some((shared) => name.startsWith(shared))
  return [...classes].filter((name) => !name.startsWith(prefix) && !name.startsWith(CORE_PREFIX) && !sharedClass(name)).sort()
}

export function checkNamingPrefix(rel: string, css: string, prefix: string): string[] {
  const tokens = new Set(parseCss(css).blocks.flatMap((block) => block.declarations.map((d) => d.prop).filter((prop) => prop.startsWith('--'))))
  return [
    ...foreignClasses(css, prefix).map((name) => `${rel}: class .${name} lacks the prefix "${prefix}" (or "${CORE_PREFIX}" for a Core hook)`),
    ...[...tokens]
      .filter((token) => !token.slice(2).startsWith(prefix) && !token.slice(2).startsWith(CORE_PREFIX))
      .sort()
      .map((token) => `${rel}: token ${token} lacks the prefix "${prefix}" (or "${CORE_PREFIX}" for a Core token)`),
  ]
}

/** Core restates tokens of the host (--text-base), so only its classes are held to the prefix. */
export function checkCoreClassNames(rel: string, css: string): string[] {
  return foreignClasses(css, CORE_PREFIX).map((name) => `${rel}: class .${name} lacks the prefix "${CORE_PREFIX}"`)
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** `volumes`: the volume folders of the series; a quoted volume id is then caught as well as a whole template key. */
export function checkSeriesTargetsOneVolume(rel: string, text: string, series: string, volumes: readonly string[] = []): string[] {
  if (rel.endsWith('.css')) {
    const wholeSeries = `[data-book^="${series}/"]`
    const namesVolume = (value: string) => volumes.some((volume) => value === volume || value.endsWith(`/${volume}`))
    const targetsOneVolume = (attr: string) => {
      if (/^\[data-book(?![\w-])/.test(attr)) return attr.replaceAll("'", '"') !== wholeSeries
      const value = /["']([^"']*)["']/.exec(attr)?.[1]
      return value !== undefined && namesVolume(value)
    }
    return selectorsOf(text)
      .filter((selector) => (selector.match(/\[[^\]]*\]/g) ?? []).some(targetsOneVolume))
      .map((selector) => `${rel}: "${selector}" targets one volume; a series selects ${wholeSeries} and lets tokens or data carry the difference`)
  }
  const templateKey = new RegExp(`(?<![\\w/-])${escapeRegExp(series)}/[a-z0-9][a-z0-9-]*(?![\\w-]|:)`, 'g')
  const named = [...text.matchAll(templateKey)].map((match) => match[0])
  if (volumes.length > 0) {
    const volumeId = new RegExp(`(['"\`])(${volumes.map(escapeRegExp).join('|')})\\1`, 'g')
    named.push(...[...text.matchAll(volumeId)].map((match) => match[2]!))
  }
  const wholeSeriesSelector = new RegExp(`\\[data-book\\^=\\\\?["']${escapeRegExp(series)}/\\\\?["']\\]`, 'g')
  const asks = [...text.replace(wholeSeriesSelector, '').matchAll(/\btemplateKey\b|data-book(?![\w-])|\bdataset\.book\b/g)].map((match) => match[0])
  return [
    ...named.map((name) => `${rel}: names the volume "${name}"; series code serves every volume, a difference is an option the volume passes in or a value in the data`),
    ...asks.map((word) => `${rel}: reads ${word}; series code never asks which volume it draws: a difference is a token, an option the volume passes in, or a value in the data`),
  ]
}

export function checkCoreTargetsABook(rel: string, css: string): string[] {
  return selectorsOf(css)
    .filter((selector) => /\[data-book\s*[~|^$*]?=/.test(selector))
    .map((selector) => `${rel}: "${selector}" targets one volume; Core draws every book alike, the look of a book lives in its series`)
}

const SOURCE_ROOT_ENTRIES = new Set(['core', 'series', 'volumes', 'css.d.ts'])

/** Where a file may sit at all. These have no baseline and take no exception. */
export function checkSourceLayout(rels: readonly string[], volumesBySeries: ReadonlyMap<string, readonly string[]>): string[] {
  const faults = new Set<string>()
  for (const rel of rels) {
    const [, top = '', second = '', third] = rel.split('/')
    if (!SOURCE_ROOT_ENTRIES.has(top)) faults.add(`src/${top}: src/ holds core/, series/, volumes/ and css.d.ts; what a series draws lives in src/series/<series>/`)
    else if (top === 'series' && third === undefined) faults.add(`${rel}: src/series/ holds one folder per series`)
    else if (top === 'series' && !volumesBySeries.has(second)) faults.add(`src/series/${second}: no volume under src/volumes/${second}/; a series folder exists only for a series that has volumes`)
    else if (top === 'volumes' && third === undefined && second !== 'registry.ts') faults.add(`${rel}: src/volumes/ holds registry.ts and one folder per series`)
  }
  return [...faults].sort()
}

export function checkPrefixRegistry(seriesKeys: readonly string[], classPrefix: Readonly<Record<string, string>>): string[] {
  const problems: string[] = []
  for (const series of seriesKeys) {
    if (classPrefix[series] === undefined) problems.push(`series-conformance.json: series "${series}" has no classPrefix`)
  }
  const owners = new Map<string, string>([[CORE_PREFIX, 'Core']])
  for (const [series, prefix] of Object.entries(classPrefix)) {
    if (!/^[a-z][a-z0-9]*-$/.test(prefix)) problems.push(`series-conformance.json: prefix "${prefix}" of "${series}" must be lowercase letters or digits followed by one dash`)
    const owner = owners.get(prefix)
    if (owner !== undefined) problems.push(`series-conformance.json: prefix "${prefix}" of "${series}" already belongs to ${owner}`)
    owners.set(prefix, series)
  }
  return problems
}

/**
 * The series this tree has that main did not know where the branch left it: neither a folder of src/volumes/ there,
 * nor a prefix registered in its series-conformance.json. A series is announced on main before its first volume is written.
 */
export function unregisteredSeries(now: readonly string[], before: readonly string[], registeredBefore: readonly string[]): string[] {
  const known = new Set([...before, ...registeredBefore])
  return now.filter((series) => !known.has(series)).sort()
}

export const BOOK_FILE_LINE_LIMIT = 300
const BOOK_FILE_RE = /^src\/(?:series|volumes)\/.+\.(?:css|tsx?)$/

function lineCount(text: string): number {
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}

/**
 * The files of the series and the volumes that are too long: past the limit, or, for a file that was already past it
 * where the branch left main, longer than it was there. A file under a new path starts with no allowance.
 */
export function overgrownBookFiles(now: Readonly<Record<string, number>>, before: Readonly<Record<string, number>>): string[] {
  const findings: string[] = []
  for (const rel of Object.keys(now).sort()) {
    const lines = now[rel] ?? 0
    const inherited = before[rel] ?? 0
    if (lines <= Math.max(BOOK_FILE_LINE_LIMIT, inherited)) continue
    const limit = inherited > BOOK_FILE_LINE_LIMIT ? `${String(inherited)} (its length on main)` : String(BOOK_FILE_LINE_LIMIT)
    findings.push(`${rel}: ${String(lines)} lines, the limit is ${limit}`)
  }
  return findings
}

export function pathKeyOf(message: string): string {
  return message.slice(0, message.indexOf(': '))
}

export function countByPath(messages: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const key of messages.map(pathKeyOf).sort()) counts[key] = (counts[key] ?? 0) + 1
  return counts
}

export function applyExceptions(violations: SeriesViolations, exceptions: readonly SeriesException[]): SeriesViolations {
  const excepted = new Set(exceptions.map((exception) => `${exception.rule}\n${exception.path}`))
  return Object.fromEntries(
    SERIES_RULE_IDS.map((rule) => [rule, violations[rule].filter((message) => !excepted.has(`${rule}\n${pathKeyOf(message)}`))]),
  ) as SeriesViolations
}

export function validateExceptions(exceptions: readonly SeriesException[], violations: SeriesViolations, adrExists: (adr: string) => boolean): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  for (const exception of exceptions) {
    const label = `exception ${exception.rule} @ ${exception.path}`
    if (seen.has(label)) problems.push(`${label}: listed twice`)
    seen.add(label)
    if (!(SERIES_RULE_IDS as readonly string[]).includes(exception.rule)) {
      problems.push(`${label}: unknown rule; use one of ${SERIES_RULE_IDS.join(', ')}`)
      continue
    }
    if (!violations[exception.rule as SeriesRuleId].some((message) => pathKeyOf(message) === exception.path)) {
      problems.push(`${label}: the path no longer breaks the rule; remove the exception`)
    }
    if (!/^\d{4}$/.test(exception.adr)) problems.push(`${label}: adr must be the four digits of a decision in docs/architecture/decisions/`)
    else if (!adrExists(exception.adr)) problems.push(`${label}: docs/architecture/decisions/${exception.adr}-*.md does not exist`)
    if (exception.reason.trim().length < MIN_REASON_LENGTH) problems.push(`${label}: reason must say why this volume may differ (${MIN_REASON_LENGTH} characters or more)`)
  }
  return problems
}

export function compareWithBaseline(
  actual: Record<SeriesRuleId, Record<string, number>>,
  baseline: Record<SeriesRuleId, Record<string, number>>,
): { worse: string[]; stale: string[] } {
  const worse: string[] = []
  const stale: string[] = []
  for (const rule of SERIES_RULE_IDS) {
    const now = actual[rule] ?? {}
    const before = baseline[rule] ?? {}
    for (const key of [...new Set([...Object.keys(now), ...Object.keys(before)])].sort()) {
      const line = `${rule}: ${key}: baseline ${before[key] ?? 0}, now ${now[key] ?? 0}`
      if ((now[key] ?? 0) > (before[key] ?? 0)) worse.push(line)
      if ((now[key] ?? 0) < (before[key] ?? 0)) stale.push(line)
    }
  }
  return { worse, stale }
}

type Counts = Record<SeriesRuleId, Record<string, number>>

/** Counts by rule and by owner: the series of the path, or "core". Files of one series may trade violations, its total may not grow. */
export function totalsBySeries(counts: Counts): Counts {
  const totals = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, {} as Record<string, number>])) as Counts
  for (const rule of SERIES_RULE_IDS) {
    for (const [path, count] of Object.entries(counts[rule] ?? {})) {
      const owner = /^src\/(?:series|volumes)\/([^/]+)/.exec(path)?.[1] ?? 'core'
      totals[rule][owner] = (totals[rule][owner] ?? 0) + count
    }
  }
  return totals
}

/** What `now` has more of than `before`, by rule and by series, under the exceptions `before` was allowed. */
export function addedSince(now: SeriesViolations, before: SeriesViolations, exceptions: readonly SeriesException[]): string[] {
  const totals = (violations: SeriesViolations) => {
    const allowed = applyExceptions(violations, exceptions)
    return totalsBySeries(Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, countByPath(allowed[rule])])) as Counts)
  }
  return compareTotals(totals(now), totals(before))
}

export function compareTotals(now: Counts, before: Counts): string[] {
  const grew: string[] = []
  for (const rule of SERIES_RULE_IDS) {
    for (const [owner, count] of Object.entries(now[rule] ?? {})) {
      const was = before[rule]?.[owner] ?? 0
      if (count > was) grew.push(`${rule}: ${owner}: was ${was}, now ${count}`)
    }
  }
  return grew.sort()
}

interface SourceFile {
  readonly rel: string
  readonly text: string
}

function readSources(pkgRoot: string): SourceFile[] {
  const srcRoot = join(pkgRoot, 'src')
  if (!existsSync(srcRoot)) return []
  return readdirSync(srcRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({ rel: relative(pkgRoot, file).split(sep).join('/'), text: readFileSync(file, 'utf8') }))
    .sort((a, b) => a.rel.localeCompare(b.rel))
}

export interface SeriesConformanceScan {
  /** Every series under src/volumes, with its volumes. */
  readonly series: ReadonlyMap<string, readonly string[]>
  readonly multiVolumeSeries: readonly string[]
  readonly violations: SeriesViolations
  /** Line count of every code and style file under src/series and src/volumes. */
  readonly sizes: Readonly<Record<string, number>>
  /** Files in a place no book may use: no baseline, no exception. */
  readonly layout: readonly string[]
  /** Faults of series-conformance.json itself. */
  readonly problems: readonly string[]
}

export function collectSeriesConformance(pkgRoot: string, classPrefix: Readonly<Record<string, string>>): SeriesConformanceScan {
  const files = readSources(pkgRoot)
  const series = new Map<string, string[]>()
  for (const file of files) {
    const ref = volumeRef(file.rel)
    if (ref === null) continue
    const volumes = series.get(ref.series) ?? []
    if (!volumes.includes(ref.volume)) volumes.push(ref.volume)
    series.set(ref.series, volumes)
  }
  const seriesDirs = new Set(files.map((file) => /^src\/series\/([^/]+)\//.exec(file.rel)?.[1]).filter((name) => name !== undefined))
  const seriesKeys = [...new Set([...series.keys(), ...seriesDirs])].sort()
  const multiVolumeSeries = [...series].filter(([, volumes]) => volumes.length > 1).map(([name]) => name)

  const violations = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, [] as string[]])) as SeriesViolations
  const isCss = (file: SourceFile) => file.rel.endsWith('.css')
  const isCode = (file: SourceFile) => CODE_RE.test(file.rel)
  const coreSources = files.filter((file) => file.rel.startsWith('src/core/') && (isCss(file) || isCode(file)))

  for (const file of files) {
    if (file.rel.startsWith('src/volumes/') && volumeRef(file.rel) === null) violations['volume-files'].push(...checkVolumeFile(file.rel))
  }
  for (const file of coreSources.filter(isCss)) {
    violations['naming-prefix'].push(...checkCoreClassNames(file.rel, file.text))
    violations['series-targets-one-volume'].push(...checkCoreTargetsABook(file.rel, file.text))
  }

  for (const name of seriesKeys) {
    const seriesFiles = files.filter((file) => file.rel.startsWith(`src/series/${name}/`) && (isCss(file) || isCode(file)))
    const volumeFiles = files.filter((file) => volumeRef(file.rel)?.series === name)
    const prefix = classPrefix[name]

    const volumes = series.get(name) ?? []
    for (const file of seriesFiles) violations['series-targets-one-volume'].push(...checkSeriesTargetsOneVolume(file.rel, file.text, name, volumes))
    if (prefix !== undefined) {
      for (const file of [...seriesFiles, ...volumeFiles].filter(isCss)) violations['naming-prefix'].push(...checkNamingPrefix(file.rel, file.text, prefix))
    }
    if (!multiVolumeSeries.includes(name)) continue

    for (const file of volumeFiles) {
      violations['volume-files'].push(...checkVolumeFile(file.rel))
      if (isCss(file)) violations['volume-css-tokens-only'].push(...checkVolumeCssTokensOnly(file.rel, file.text))
      if (isCode(file)) violations['volume-imports'].push(...checkVolumeImports(file.rel, file.text))
    }
    const sharedSources = [...coreSources, ...seriesFiles].map((file) => file.text)
    for (const volume of volumes) {
      const dir = `src/volumes/${name}/${volume}`
      const volumeCss = volumeFiles.filter((file) => file.rel.startsWith(`${dir}/`) && isCss(file)).map((file) => file.text)
      violations['volume-token-table'].push(
        ...checkVolumeTokenTable({ pathKey: dir, volumeCss: volumeCss.join('\n'), sharedSources, tokenPrefixes: prefix === undefined ? [CORE_PREFIX] : [CORE_PREFIX, prefix] }),
      )
    }
  }

  return {
    series,
    multiVolumeSeries,
    violations,
    sizes: Object.fromEntries(files.filter((file) => BOOK_FILE_RE.test(file.rel)).map((file) => [file.rel, lineCount(file.text)])),
    layout: checkSourceLayout(files.map((file) => file.rel), series),
    problems: checkPrefixRegistry(seriesKeys, classPrefix),
  }
}
