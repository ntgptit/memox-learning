import { posix } from 'node:path'

import { extractSpecifiers } from './architecture-guard-checks.ts'
import { splitTopLevelSelectors } from './architecture-guard-css.ts'
import { GROUPING_AT_RULES, parseCss, stripCssComments } from './series-conformance-css.ts'

export const VOLUME_FILES: readonly string[] = ['index.ts', 'manifest.ts', 'styles/palette.css']
export const CORE_PREFIX = 'eb-'

const SHARED_CLASSES = new Set(['dark', 'sr-only'])
const SHARED_CLASS_PREFIXES = ['scheme-']

interface VolumeRef {
  readonly series: string
  readonly volume: string
  readonly inner: string
}

export function volumeRef(rel: string): VolumeRef | null {
  const match = /^src\/volumes\/([^/]+)\/([^/]+)\/(.+)$/.exec(rel)
  return match ? { series: match[1]!, volume: match[2]!, inner: match[3]! } : null
}

export function checkVolumeFile(rel: string): string[] {
  const loose = /^src\/volumes\/([^/]+)\/[^/]+$/.exec(rel)
  if (loose) return [`${rel}: src/volumes/${loose[1]!}/ holds volume folders only; what its volumes share lives in src/series/${loose[1]!}/`]
  const ref = volumeRef(rel)
  if (ref === null || VOLUME_FILES.includes(ref.inner)) return []
  return [`${rel}: a volume holds only ${VOLUME_FILES.join(', ')}, from the first volume of a series on; move this into src/series/${ref.series}/`]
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
    violations.push(`${rel}: calls ${match[1]}; the kit of a series is built in src/series/${ref.series}/`)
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

/**
 * `volumes`: the volume folders of the series; a quoted volume id is then caught as well as a whole template key.
 * A folder named by a number ("1") is known by its whole key only: the bare number is an ordinary value everywhere.
 */
export function checkSeriesTargetsOneVolume(rel: string, text: string, series: string, volumes: readonly string[] = []): string[] {
  const bareIds = volumes.filter((volume) => !/^\d+$/.test(volume))
  if (rel.endsWith('.css')) {
    const wholeSeries = `[data-book^="${series}/"]`
    const namesVolume = (value: string) =>
      bareIds.some((volume) => value === volume || value.endsWith(`/${volume}`)) || volumes.some((volume) => value === `${series}/${volume}` || value.endsWith(`/${series}/${volume}`))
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
  if (bareIds.length > 0) {
    const volumeId = new RegExp(`(['"\`])(${bareIds.map(escapeRegExp).join('|')})\\1`, 'g')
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

/** `schema.ts` is the `./schema` door of the package: the schema of Core with the custom blocks of every series registered (layer-imports keeps what it may load). */
const SOURCE_ROOT_ENTRIES = new Set(['core', 'series', 'volumes', 'css.d.ts', 'schema.ts'])

/** Where a file may sit at all. These have no baseline and take no exception. */
export function checkSourceLayout(rels: readonly string[], volumesBySeries: ReadonlyMap<string, readonly string[]>): string[] {
  const faults = new Set<string>()
  for (const rel of rels) {
    const [, top = '', second = '', third] = rel.split('/')
    if (!SOURCE_ROOT_ENTRIES.has(top)) faults.add(`src/${top}: src/ holds core/, series/, volumes/, css.d.ts and schema.ts (the ./schema door); what a series draws lives in src/series/<series>/`)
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
