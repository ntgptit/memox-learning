import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

import { type GuardSource, collectArchitectureGuard } from './architecture-guard-scan.ts'
import {
  CORE_PREFIX,
  checkCoreClassNames,
  checkCoreTargetsABook,
  checkNamingPrefix,
  checkPrefixRegistry,
  checkSeriesTargetsOneVolume,
  checkSourceLayout,
  checkVolumeCssTokensOnly,
  checkVolumeFile,
  checkVolumeImports,
  checkVolumeTokenTable,
  volumeRef,
} from './series-conformance-rules.ts'
import { checkRegistryImports, checkSeriesDoor, checkSeriesLayers, checkSeriesLayout, checkSeriesNames, strategySlotsOf } from './series-conformance-skeleton.ts'
import { ARCHITECTURE_RULE_IDS, SERIES_RULE_IDS, type SeriesViolations } from './series-conformance-types.ts'

const CODE_RE = /\.(?:tsx?|jsx?|mjs|cjs)$/
const BOOK_FILE_RE = /^src\/(?:series|volumes)\/.+\.(?:css|tsx?)$/
/** The files of Core whose length ADR-0011 capped (G-c): the blocks, the strategies and the cue table. */
const CORE_SIZED_FILE_RE = /^src\/core\/(?:(?:blocks|strategies)\/.+\.(?:tsx?|jsx?|mjs|cjs)|primitives\/book-cue-table\.tsx)$/
/** The checkout this guard runs from: the AST checks load the TypeScript compiler from its node_modules, whatever tree they read. */
const CHECKOUT_ROOT = resolve(import.meta.dirname, '../../..')
/** Where Core names the strategies a kit may fill; a file in strategies/ of a series is named after one of them (ADR-0015). */
const STRATEGY_CONTRACTS = 'src/core/strategies/contracts.ts'

function lineCount(text: string): number {
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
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

/** What the rules of ADR-0011 read outside src/ of the package. */
export interface GuardContext {
  /** The production sources of apps/web/src, for the rule that keeps fixtures out of them. */
  readonly webFiles: readonly GuardSource[]
  /** The schemes the app keeps light under its dark variant (apps/web/src/index.css). */
  readonly lightSchemes: readonly string[]
}

export interface SeriesConformanceScan {
  /** Every series under src/volumes, with its volumes. */
  readonly series: ReadonlyMap<string, readonly string[]>
  readonly violations: SeriesViolations
  /** Line count of every code and style file under src/series and src/volumes, and of the Core files ADR-0011 capped. */
  readonly sizes: Readonly<Record<string, number>>
  /** How many files of src/ were read. */
  readonly fileCount: number
  /** Files in a place no book may use: no baseline, no exception. */
  readonly layout: readonly string[]
  /** Faults of series-conformance.json itself. */
  readonly problems: readonly string[]
}

export function collectSeriesConformance(pkgRoot: string, classPrefix: Readonly<Record<string, string>>, context: GuardContext): SeriesConformanceScan {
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

  const violations = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, [] as string[]])) as SeriesViolations
  const isCss = (file: SourceFile) => file.rel.endsWith('.css')
  const isCode = (file: SourceFile) => CODE_RE.test(file.rel)
  const coreSources = files.filter((file) => file.rel.startsWith('src/core/') && (isCss(file) || isCode(file)))
  const strategySlots = strategySlotsOf(files.find((file) => file.rel === STRATEGY_CONTRACTS)?.text ?? '')

  for (const file of files) {
    if (file.rel.startsWith('src/volumes/') && volumeRef(file.rel) === null) violations['volume-files'].push(...checkVolumeFile(file.rel))
    violations['series-door'].push(...checkRegistryImports(file.rel, file.text))
  }
  for (const file of coreSources.filter(isCss)) {
    violations['naming-prefix'].push(...checkCoreClassNames(file.rel, file.text))
    violations['series-targets-one-volume'].push(...checkCoreTargetsABook(file.rel, file.text))
  }

  for (const name of seriesKeys) {
    const seriesFiles = files.filter((file) => file.rel.startsWith(`src/series/${name}/`) && (isCss(file) || isCode(file)))
    const volumeFiles = files.filter((file) => volumeRef(file.rel)?.series === name)
    const prefix = classPrefix[name]

    const seriesDir = `src/series/${name}/`
    const everySeriesFile = files.filter((file) => file.rel.startsWith(seriesDir))
    for (const file of everySeriesFile) {
      violations['series-layout'].push(...checkSeriesLayout(file.rel))
      if (isCode(file)) violations['series-layers'].push(...checkSeriesLayers(file.rel, file.text))
    }
    violations['series-names'].push(...checkSeriesNames({ series: name, files: new Map(everySeriesFile.map((file) => [file.rel.slice(seriesDir.length), file.text])), strategySlots }))

    const volumes = series.get(name) ?? []
    for (const file of seriesFiles) violations['series-targets-one-volume'].push(...checkSeriesTargetsOneVolume(file.rel, file.text, name, volumes))
    if (prefix !== undefined) {
      for (const file of [...seriesFiles, ...volumeFiles].filter(isCss)) violations['naming-prefix'].push(...checkNamingPrefix(file.rel, file.text, prefix))
    }
    for (const file of volumeFiles) {
      violations['volume-files'].push(...checkVolumeFile(file.rel))
      if (isCss(file)) violations['volume-css-tokens-only'].push(...checkVolumeCssTokensOnly(file.rel, file.text))
      if (isCode(file)) violations['volume-imports'].push(...checkVolumeImports(file.rel, file.text))
      if (isCode(file)) violations['series-door'].push(...checkSeriesDoor(file.rel, file.text))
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

  const architecture = collectArchitectureGuard({ files, series: [...series.keys()], prefixes: Object.values(classPrefix), webFiles: context.webFiles, lightSchemes: context.lightSchemes, repoRoot: CHECKOUT_ROOT })
  for (const rule of ARCHITECTURE_RULE_IDS) violations[rule].push(...architecture[rule])

  return {
    series,
    violations,
    sizes: Object.fromEntries(files.filter((file) => BOOK_FILE_RE.test(file.rel) || CORE_SIZED_FILE_RE.test(file.rel)).map((file) => [file.rel, lineCount(file.text)])),
    fileCount: files.length,
    layout: checkSourceLayout(files.map((file) => file.rel), series),
    problems: [
      ...checkPrefixRegistry(seriesKeys, classPrefix),
      ...(strategySlots.length === 0 ? [`${STRATEGY_CONTRACTS}: no key of interface EbookStrategies could be read; the names of the files in strategies/ are checked against them`] : []),
    ],
  }
}
