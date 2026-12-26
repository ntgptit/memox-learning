import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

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
import { SERIES_RULE_IDS, type SeriesViolations } from './series-conformance-types.ts'

const CODE_RE = /\.(?:tsx?|jsx?|mjs|cjs)$/
const BOOK_FILE_RE = /^src\/(?:series|volumes)\/.+\.(?:css|tsx?)$/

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
