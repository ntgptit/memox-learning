import { posix } from 'node:path'

import { extractSpecifiers } from './architecture-guard-checks.ts'
import { volumeRef } from './series-conformance-rules.ts'

/** ADR-0015: the places a file of a series may sit in. */
export const SERIES_ROOT_FILES = { 'index.ts': 'index', 'schema.ts': 'schema', 'kit.tsx': 'kit', 'fonts.ts': 'fonts-entry' } as const
export const SERIES_FOLDERS = ['model', 'ui', 'strategies', 'blocks', 'styles', 'fonts'] as const

type SeriesFolder = (typeof SERIES_FOLDERS)[number]
export type SeriesPlace = (typeof SERIES_ROOT_FILES)[keyof typeof SERIES_ROOT_FILES] | SeriesFolder

const SKELETON = `${Object.keys(SERIES_ROOT_FILES).join(', ')} and the flat folders ${SERIES_FOLDERS.map((folder) => `${folder}/`).join(', ')}`
const CODE_RE = /\.tsx?$/
const SCHEMA_RE = /\.schema\.ts$/

export function seriesRef(rel: string): { series: string; inner: string } | null {
  const match = /^src\/series\/([^/]+)\/(.+)$/.exec(rel)
  return match ? { series: match[1]!, inner: match[2]! } : null
}

export function seriesPlaceOf(inner: string): SeriesPlace | null {
  if (Object.hasOwn(SERIES_ROOT_FILES, inner)) return SERIES_ROOT_FILES[inner as keyof typeof SERIES_ROOT_FILES]
  const [folder, file, deeper] = inner.split('/')
  if (file === undefined || deeper !== undefined) return null
  return (SERIES_FOLDERS as readonly string[]).includes(folder!) ? (folder as SeriesFolder) : null
}

export function seriesExportStem(series: string): string {
  return series.replace(/-([a-z0-9])/g, (_dash, letter: string) => letter.toUpperCase())
}

/** The keys of `interface EbookStrategies` in src/core/strategies/contracts.ts, in kebab-case. */
export function strategySlotsOf(contractsSource: string): string[] {
  const body = /interface\s+EbookStrategies\s*\{([\s\S]*?)\n\}/.exec(contractsSource)?.[1] ?? ''
  return [...body.matchAll(/^\s*(?:readonly\s+)?([A-Za-z]\w*)\??\s*:/gm)].map((match) => match[1]!.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`))
}

const FOLDER_HOLDS: Record<SeriesFolder, { test: (file: string) => boolean; holds: string }> = {
  model: { test: (file) => /\.ts$/.test(file) && !SCHEMA_RE.test(file), holds: 'plain .ts files; a component goes to ui/, the schema of a custom block to blocks/' },
  ui: { test: (file) => /\.tsx$/.test(file), holds: '.tsx components; plain TypeScript goes to model/, CSS to styles/' },
  strategies: { test: (file) => CODE_RE.test(file), holds: 'one .ts or .tsx file per strategy of Core' },
  blocks: { test: (file) => /\.tsx$/.test(file) || SCHEMA_RE.test(file) || file === 'renderers.ts', holds: '<name>.tsx and <name>.schema.ts per custom block, and renderers.ts; other plain TypeScript goes to model/' },
  styles: { test: (file) => /\.css$/.test(file), holds: '.css files' },
  fonts: { test: (file) => !/\.(?:[cm]?[jt]sx?|css)$/.test(file), holds: 'font files and their licence; code goes to fonts.ts, @font-face to styles/' },
}

export function checkSeriesLayout(rel: string): string[] {
  const ref = seriesRef(rel)
  if (ref === null) return []
  const place = seriesPlaceOf(ref.inner)
  if (place === null) return [`${rel}: has no place in the skeleton of a series (ADR-0015); src/series/${ref.series}/ holds ${SKELETON}`]
  if (!(SERIES_FOLDERS as readonly string[]).includes(place)) return []
  const folder = FOLDER_HOLDS[place as SeriesFolder]
  return folder.test(ref.inner.slice(place.length + 1)) ? [] : [`${rel}: ${place}/ holds ${folder.holds}`]
}

const DOOR_TARGETS = ['fonts.ts', 'styles/series.css', 'kit.tsx', 'blocks/renderers.ts']
const isBlockSchema = (inner: string) => seriesPlaceOf(inner) === 'blocks' && SCHEMA_RE.test(inner)

/** What a file in `place` may import inside its own series. */
const MAY_IMPORT: Record<SeriesPlace, { test: (targetInner: string) => boolean; allowed: string }> = {
  model: { test: (inner) => seriesPlaceOf(inner) === 'model', allowed: 'model/' },
  ui: { test: (inner) => ['ui', 'model'].includes(seriesPlaceOf(inner) ?? ''), allowed: 'ui/ and model/' },
  strategies: { test: (inner) => ['strategies', 'ui', 'model'].includes(seriesPlaceOf(inner) ?? ''), allowed: 'strategies/, ui/ and model/' },
  blocks: { test: (inner) => ['blocks', 'ui', 'model'].includes(seriesPlaceOf(inner) ?? ''), allowed: 'blocks/, ui/ and model/' },
  kit: { test: (inner) => ['model', 'ui', 'strategies', 'blocks'].includes(seriesPlaceOf(inner) ?? ''), allowed: 'model/, ui/, strategies/ and blocks/' },
  index: { test: (inner) => DOOR_TARGETS.includes(inner), allowed: DOOR_TARGETS.join(', ') },
  schema: { test: isBlockSchema, allowed: 'blocks/*.schema.ts' },
  'fonts-entry': { test: (inner) => seriesPlaceOf(inner) === 'styles', allowed: 'styles/*.css' },
  styles: { test: () => true, allowed: '' },
  fonts: { test: () => true, allowed: '' },
}
const SCHEMA_MAY_IMPORT = { test: (inner: string) => isBlockSchema(inner) || seriesPlaceOf(inner) === 'model', allowed: 'blocks/*.schema.ts and model/' }

export function checkSeriesLayers(rel: string, source: string): string[] {
  const ref = seriesRef(rel)
  const place = ref === null ? null : seriesPlaceOf(ref.inner)
  if (ref === null || place === null || !CODE_RE.test(rel)) return []
  const blockSchema = isBlockSchema(ref.inner)
  const plain = place === 'model' || place === 'schema' || blockSchema
  const rule = blockSchema ? SCHEMA_MAY_IMPORT : MAY_IMPORT[place]
  const violations: string[] = []
  for (const { specifier } of extractSpecifiers(source)) {
    if (!specifier.startsWith('.')) {
      if (plain && /^react(?:-dom)?(?:\/|$)/.test(specifier)) violations.push(`${rel}: imports "${specifier}"; this file is plain TypeScript, React belongs in ui/, strategies/ and the .tsx of blocks/`)
      else if (place !== 'fonts-entry' && /\.(?:css|woff2?)$/.test(specifier)) violations.push(`${rel}: imports "${specifier}"; fonts and their stylesheets are loaded in fonts.ts only`)
      continue
    }
    const target = posix.normalize(posix.join(posix.dirname(rel), specifier))
    const targetRef = seriesRef(target)
    if (targetRef === null || targetRef.series !== ref.series) {
      if (plain && target.endsWith('.tsx')) violations.push(`${rel}: imports "${specifier}"; this file is plain TypeScript and imports no .tsx`)
      continue
    }
    if (rule.test(targetRef.inner)) continue
    violations.push(`${rel}: imports "${specifier}" (${targetRef.inner}); inside its series this file may import ${rule.allowed}`)
  }
  return violations
}

export function checkSeriesDoor(rel: string, source: string): string[] {
  const ref = volumeRef(rel)
  if (ref === null || !CODE_RE.test(rel)) return []
  const seriesDir = `src/series/${ref.series}/`
  const door = `${seriesDir}${ref.inner === 'manifest.ts' ? 'schema.ts' : 'index.ts'}`
  const palette = `src/volumes/${ref.series}/${ref.volume}/styles/palette.css`
  const targets = extractSpecifiers(source)
    .filter(({ specifier }) => specifier.startsWith('.'))
    .map(({ specifier }) => ({ specifier, target: posix.normalize(posix.join(posix.dirname(rel), specifier)) }))
  const violations = targets
    .filter(({ target }) => target.startsWith(seriesDir) && target !== door)
    .map(({ specifier }) => `${rel}: imports "${specifier}"; ${ref.inner === 'manifest.ts' ? 'the manifest of a volume' : 'a volume'} reaches its series only through ${door}`)
  const doorAt = targets.findIndex(({ target }) => target === door)
  const paletteAt = targets.findIndex(({ target }) => target === palette)
  if (ref.inner === 'index.ts' && doorAt !== -1 && paletteAt !== -1 && paletteAt < doorAt) {
    violations.push(`${rel}: imports ./styles/palette.css before the door of its series; the door loads the CSS of the series, and the palette of the volume must come after it`)
  }
  return violations
}

const REGISTRY = 'src/volumes/registry.ts'
const REGISTRY_LOADS = 'the registry loads the manifest.ts of a volume at once and its index.ts through import(), so that no kit is loaded before its book is opened'

/** registry.ts, the one file every new book edits, reaches a book only through the two files of its volume: never a series, never a whole volume at once. */
export function checkRegistryImports(rel: string, source: string): string[] {
  if (rel !== REGISTRY) return []
  const violations: string[] = []
  for (const { specifier, dynamic } of extractSpecifiers(source)) {
    if (!specifier.startsWith('.')) {
      violations.push(`${rel}: imports "${specifier}"; the registry imports only Core and the volumes`)
      continue
    }
    const target = posix.normalize(posix.join(posix.dirname(rel), specifier))
    if (target.startsWith('src/core/')) continue
    if (target.startsWith('src/series/')) {
      violations.push(`${rel}: imports "${specifier}"; the registry reaches a series only through its volumes`)
      continue
    }
    if (volumeRef(target)?.inner === (dynamic ? 'index.ts' : 'manifest.ts')) continue
    violations.push(`${rel}: imports "${specifier}" ${dynamic ? 'through import()' : 'at once'}; ${REGISTRY_LOADS}`)
  }
  return violations
}

function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
}

/** The names a module exports; `*` stands for an `export * from`. */
function exportedNames(source: string): string[] {
  const text = withoutComments(source)
  const declared = [...text.matchAll(/\bexport\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g)].map((match) => match[1]!)
  const listed = [...text.matchAll(/\bexport\s+(?:type\s+)?\{([^}]*)\}/g)].flatMap((match) =>
    match[1]!
      .split(',')
      .map((entry) => entry.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop()!)
      .filter((name) => name !== ''),
  )
  return [...declared, ...listed, ...(/\bexport\s+\*/.test(text) ? ['*'] : [])]
}

/** True when a module holds anything besides imports and re-exports. */
function definesSomething(source: string): boolean {
  return withoutComments(source).replace(/\b(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"][^'"]+['"]\s*;?/g, '').trim() !== ''
}

export interface SeriesNamesInput {
  readonly series: string
  /** Every file of the series: its path inside src/series/<series>/, and its text. */
  readonly files: ReadonlyMap<string, string>
  /** The strategy slots of Core, in kebab-case (strategySlotsOf). */
  readonly strategySlots: readonly string[]
}

export function checkSeriesNames({ series, files, strategySlots }: SeriesNamesInput): string[] {
  const dir = `src/series/${series}`
  const stem = seriesExportStem(series)
  const kitNames = [`${stem}SeriesKit`, `create${stem[0]!.toUpperCase()}${stem.slice(1)}SeriesKit`]
  const exportPrefixes = kitNames.map((name) => name.slice(0, -'Kit'.length))
  const renderersName = `${stem}SeriesCustomBlockRenderers`
  const inners = [...files.keys()].sort()
  const blockSchemas = inners.filter(isBlockSchema)
  const hasCss = inners.some((inner) => seriesPlaceOf(inner) === 'styles')
  const imports = (inner: string, specifier: string) => extractSpecifiers(files.get(inner) ?? '').some((found) => found.specifier === specifier)
  const violations: string[] = []

  const kit = files.get('kit.tsx')
  if (kit === undefined) violations.push(`${dir}: has no kit.tsx; the kit of a series is built in kit.tsx`)
  else if (!exportedNames(kit).some((name) => kitNames.includes(name))) violations.push(`${dir}/kit.tsx: exports neither ${kitNames.join(' nor ')}`)
  for (const inner of inners.filter((name) => CODE_RE.test(name) && name !== 'kit.tsx')) {
    const call = /\b(defineEbookKit|extendEbookKit)\s*\(/.exec(withoutComments(files.get(inner)!))
    if (call) violations.push(`${dir}/${inner}: calls ${call[1]!}; the kit of a series is built in kit.tsx only`)
  }

  const door = files.get('index.ts')
  if (door === undefined) violations.push(`${dir}: has no index.ts; the volumes of a series reach it through index.ts`)
  else {
    const exported = exportedNames(door)
    if (definesSomething(door)) violations.push(`${dir}/index.ts: defines something; the door of a series only imports and re-exports`)
    if (exported.includes('*')) violations.push(`${dir}/index.ts: has an "export *"; the door names what it exports`)
    for (const name of exported.filter((found) => found !== '*' && !exportPrefixes.some((prefix) => found.startsWith(prefix)))) {
      violations.push(`${dir}/index.ts: exports ${name}; the door exports only names that start with ${exportPrefixes.join(' or ')}`)
    }
    if (!exported.some((name) => kitNames.includes(name))) violations.push(`${dir}/index.ts: does not export the kit (${kitNames.join(' or ')})`)
    if (files.has('fonts.ts') && !imports('index.ts', './fonts.ts')) violations.push(`${dir}/index.ts: does not import ./fonts.ts; the door loads the fonts of the series`)
    if (hasCss && !imports('index.ts', './styles/series.css')) violations.push(`${dir}/index.ts: does not import ./styles/series.css; the door loads the CSS of the series`)
    if (blockSchemas.length > 0 && !exported.includes(renderersName)) violations.push(`${dir}/index.ts: does not export ${renderersName}; a volume takes the renderers of the custom blocks from the door`)
  }

  if (hasCss && !files.has('styles/series.css')) violations.push(`${dir}/styles: has no series.css; it is the stylesheet the door loads, the others join it by @import`)

  const strategyNames = strategySlots.map((slot) => `${slot}-strategy`)
  for (const inner of inners.filter((name) => seriesPlaceOf(name) === 'strategies' && CODE_RE.test(name))) {
    const base = inner.slice('strategies/'.length).replace(CODE_RE, '')
    if (!strategyNames.includes(base)) violations.push(`${dir}/${inner}: is not named after a strategy of Core (${strategyNames.join(', ')}); what a strategy draws beyond its own file goes to ui/`)
  }

  for (const inner of blockSchemas) {
    const renderer = inner.replace(SCHEMA_RE, '.tsx')
    if (!files.has(renderer)) violations.push(`${dir}/${inner}: has no renderer beside it (${renderer})`)
  }
  const schemaDoor = files.get('schema.ts')
  if (blockSchemas.length === 0) {
    if (schemaDoor !== undefined) violations.push(`${dir}/schema.ts: the series has no block schema; schema.ts exists only for custom blocks`)
    if (files.has('blocks/renderers.ts')) violations.push(`${dir}/blocks/renderers.ts: the series has no block schema; renderers.ts exists only for custom blocks`)
    return violations
  }
  if (schemaDoor === undefined) violations.push(`${dir}: has block schemas but no schema.ts; the manifest of a volume reaches them through schema.ts`)
  else {
    if (definesSomething(schemaDoor)) violations.push(`${dir}/schema.ts: defines something; the door of the schemas only imports and re-exports`)
    for (const inner of blockSchemas.filter((name) => !imports('schema.ts', `./${name}`))) {
      violations.push(`${dir}/schema.ts: does not name ./${inner}; a block it leaves out is never validated`)
    }
  }
  const renderers = files.get('blocks/renderers.ts')
  if (renderers === undefined) violations.push(`${dir}: has block schemas but no blocks/renderers.ts, the table of their renderers`)
  else if (!exportedNames(renderers).includes(renderersName)) violations.push(`${dir}/blocks/renderers.ts: does not export ${renderersName}`)
  return violations
}
