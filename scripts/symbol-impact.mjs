/**
 * Which tests a diff can reach, by export name rather than by file (used by scripts/unit-affected.mjs).
 *
 * `vitest related` follows files: a change to one component of the `@/shared/ui` barrel runs every test behind every file that imports the barrel.
 * This module follows names instead:
 *   1. the exports a diff changes: the changed lines are mapped to the top-level declarations they sit in; a changed helper changes the exports
 *      of the same file that use it; types, type imports, comments and blank lines change nothing at runtime;
 *   2. the files that import one of those names (directly, through a barrel, `export *` or a renamed export), whose own exports that use the name
 *      change in turn, until a test file is reached.
 * It reads the source with regular expressions, not a parser. Where a name cannot be told it does not guess: a whole-module use (`import * as`,
 * a side-effect import, `import()`, `vi.mock`) counts as using every export, and a file whose exports cannot be listed (`export *` when every
 * export changed) is handed back as `fallback`, to be followed by file as before.
 */
import { posix } from 'node:path'

const IDENT = '[A-Za-z_$][\\w$]*'
const DECLARATION = new RegExp(`^(export\\s+)?(default\\s+)?(?:declare\\s+)?(?:async\\s+)?(?:abstract\\s+)?(function\\*?|const|let|var|class|type|interface|enum|namespace)\\s+(${IDENT})`)
const TYPE_KINDS = new Set(['type', 'interface'])

/** One top-level statement: its kind, lines (1-based, inclusive) and text. Comment lines at column 0 belong to the statement above. */
export function segments(source) {
  const lines = source.split('\n')
  const result = []
  lines.forEach((text, index) => {
    const startsStatement = text !== '' && !/^[\s})\]/*`'"]/.test(text)
    if (startsStatement || result.length === 0) result.push({ start: index + 1, end: index + 1, text: [text], ...classify(text) })
    else {
      const last = result[result.length - 1]
      last.end = index + 1
      last.text.push(text)
    }
  })
  for (const segment of result) segment.text = segment.text.join('\n')
  return result
}

function classify(text) {
  if (/^import\s+type\b/.test(text)) return { kind: 'type-import' }
  if (/^import\b/.test(text)) return { kind: 'import' }
  if (/^export\s+type\s*\{/.test(text)) return { kind: 'type-import' }
  if (/^export\s+\*/.test(text)) return { kind: 'export-star' }
  if (/^export\s*\{/.test(text)) return { kind: 'export-list' }
  if (/^export\s+default\b/.test(text) && !DECLARATION.test(text)) return { kind: 'value', local: 'default', exported: ['default'] }
  const match = DECLARATION.exec(text)
  if (match === null) return { kind: text === '' ? 'blank' : 'statement' }
  const [, exportWord, defaultWord, keyword, local] = match
  const exported = exportWord === undefined ? [] : [defaultWord === undefined ? local : 'default']
  return { kind: TYPE_KINDS.has(keyword) ? 'type' : 'value', local, exported }
}

/** `{ a, b as c, type T }` → [{ imported: 'a', local: 'a' }, { imported: 'b', local: 'c' }]; type-only items are left out. */
function namedList(list) {
  return list
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '' && !item.startsWith('type '))
    .map((item) => {
      const [imported, local = imported] = item.split(/\s+as\s+/)
      return { imported, local }
    })
}

/** The names an `export { … }` list (local or re-export) gives the outside, keyed by the local name. */
function exportListNames(segment) {
  const list = /\{([^}]*)\}/.exec(segment.text)?.[1] ?? ''
  return namedList(list)
}

const isComment = (text) => /^\s*(\/\/|\/\*|\*)/.test(text) || text.trim() === ''

/**
 * What a change does inside `source`: `lines` are the changed lines ({ line, text }, line numbers of the new file); `locals` are local names whose
 * meaning changed (names imported from a changed module); `all` marks everything. Returns { every: true } when the whole file is affected (a value
 * import, a top-level statement), else { locals, exports }: the affected local declarations and the exported names they give.
 */
function analyse(source, { lines = [], locals = [], all = false }) {
  const parts = segments(source)
  const exportedNames = new Map()
  for (const part of parts) {
    if (part.kind === 'value') exportedNames.set(part.local, [...(exportedNames.get(part.local) ?? []), ...part.exported])
    if (part.kind === 'export-list' && !/\bfrom\s+['"]/.test(part.text)) {
      for (const { imported, local } of exportListNames(part)) exportedNames.set(imported, [...(exportedNames.get(imported) ?? []), local])
    }
  }
  const reexported = parts.filter((part) => part.kind === 'export-list' && /\bfrom\s+['"]/.test(part.text)).flatMap((part) => exportListNames(part).map(({ local }) => local))
  const every = { every: true, listable: !parts.some((part) => part.kind === 'export-star'), exports: [...new Set([...[...exportedNames.values()].flat(), ...reexported])] }
  if (all) return every

  const affected = new Set(locals)
  const result = new Set()
  for (const { line, text } of lines) {
    if (isComment(text)) continue
    const part = parts.find((candidate) => candidate.start <= line && line <= candidate.end) ?? parts[parts.length - 1]
    if (part === undefined) continue
    if (part.kind === 'import' || part.kind === 'statement' || part.kind === 'export-star') return every
    if (part.kind === 'value') affected.add(part.local)
    if (part.kind === 'export-list') for (const { local } of exportListNames(part)) result.add(local)
  }
  // A declaration that mentions an affected name is affected too, until nothing new is found; a top-level statement that does changes everything.
  for (let grew = true; grew; ) {
    grew = false
    if (affected.size === 0) break
    const mention = mentionOf(affected)
    for (const part of parts) {
      if (part.kind === 'statement' && mention.test(part.text)) return every
      if (part.kind !== 'value' || affected.has(part.local) || !mention.test(part.text)) continue
      affected.add(part.local)
      grew = true
    }
  }
  for (const name of affected) for (const exported of exportedNames.get(name) ?? []) result.add(exported)
  return { every: false, locals: affected, exports: [...result] }
}

/** A pattern that finds any of `names` used as an identifier (not as a property: `x.name`). */
export const mentionOf = (names) => new RegExp(`(^|[^\\w$.])(${[...names].map((name) => name.replace(/\$/g, '\\$')).join('|')})(?![\\w$])`)

/** The runtime exports of `source` that a change affects (see `analyse`), or null when they cannot be listed. */
export function affectedExports(source, change) {
  const result = analyse(source, change)
  return result.every && !result.listable ? null : result.exports
}

/** The local names of `source` a change affects (see `analyse`), or null when the whole file is. */
export function affectedLocals(source, change) {
  const result = analyse(source, change)
  return result.every ? null : result.locals
}

/** Lines a zero-context diff (`git diff -U0`) adds or removes, each with the line number it has, or would have had, in the new file. */
export function changedLines(diff) {
  const result = []
  let newLine = 0
  for (const text of diff.split('\n')) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(text)
    if (hunk !== null) {
      // A pure removal (`+n,0`) sits after line n of the new file: it is placed on that line.
      newLine = Math.max(Number(hunk[1]), 1)
      continue
    }
    if (text.startsWith('+') && !text.startsWith('+++')) result.push({ line: newLine++, text: text.slice(1) })
    else if (text.startsWith('-') && !text.startsWith('---')) result.push({ line: newLine, text: text.slice(1) })
  }
  return result
}

/** How a source file uses other modules, in source order. `whole`: a use that can reach any export (namespace, side effect, `import()`, `vi.mock`). */
export function moduleLinks(source) {
  const found = []
  const add = (index, link) => found.push({ index, link })
  for (const match of source.matchAll(/^import\s+(type\s+)?([^'"]*?)\s+from\s+['"]([^'"]+)['"]/gm)) {
    if (match[1] !== undefined) continue
    const clause = match[2]
    const names = []
    const namespace = /\*\s+as\s+([\w$]+)/.exec(clause)
    const defaultName = /^([\w$]+)\s*(,|$)/.exec(clause.trim())
    if (defaultName !== null) names.push({ imported: 'default', local: defaultName[1] })
    const braces = /\{([^}]*)\}/.exec(clause)
    if (braces !== null) names.push(...namedList(braces[1]))
    if (namespace !== null) add(match.index, { specifier: match[3], kind: 'whole', names: [{ imported: '*', local: namespace[1] }] })
    else if (names.length > 0) add(match.index, { specifier: match[3], kind: 'named', names })
  }
  for (const match of source.matchAll(/^import\s+['"]([^'"]+)['"]/gm)) add(match.index, { specifier: match[1], kind: 'whole', names: [] })
  for (const match of source.matchAll(/^export\s+(type\s+)?\{([^}]*)\}\s*from\s+['"]([^'"]+)['"]/gm)) {
    if (match[1] === undefined) add(match.index, { specifier: match[3], kind: 'reexport', names: namedList(match[2]) })
  }
  for (const match of source.matchAll(/^export\s+\*\s+(?:as\s+([\w$]+)\s+)?from\s+['"]([^'"]+)['"]/gm)) {
    add(match.index, match[1] === undefined ? { specifier: match[2], kind: 'reexport-all', names: [] } : { specifier: match[2], kind: 'reexport', names: [{ imported: '*', local: match[1] }] })
  }
  for (const match of source.matchAll(/\b(?:import|vi\.(?:mock|doMock|importActual|importMock))\(\s*['"]([^'"]+)['"]/g)) add(match.index, { specifier: match[1], kind: 'whole', names: [] })
  return found.sort((a, b) => a.index - b.index).map(({ link }) => link)
}

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js']

/** The known source file a specifier points to from `from`, or null (a package, a stylesheet, a file outside `sources`). */
function resolveSpecifier(from, specifier, sources) {
  let base
  if (specifier.startsWith('@/')) base = `apps/web/src/${specifier.slice(2)}`
  else if (specifier.startsWith('.')) base = posix.normalize(posix.join(posix.dirname(from), specifier))
  else return null
  return EXTENSIONS.map((extension) => `${base}${extension}`).find((path) => sources.has(path)) ?? null
}

export const isTestFile = (file) => /\.test\.[cm]?[jt]sx?$/.test(file)

/**
 * The test files a set of changed exports reaches. `changed`: [{ file, names }] where `names` are the changed runtime exports of `file`, or null
 * when they cannot be listed; `sources`: Map of repo-relative path → source of every file that can import one. Returns { tests, fallback } where
 * `fallback` are files to follow by file (`vitest related`) because their affected exports could not be listed, and `reached` maps each importer
 * reached to { locals, all }: the local names through which the change entered it, or `all` for a whole-module use. `stopAt`: files the walk
 * does not go through (scripts/message-impact.mjs: the providers that hand the whole message catalogue to t()).
 */
export function planSymbolImpact({ changed, sources, stopAt = new Set() }) {
  const importers = new Map()
  for (const [file, source] of sources) {
    for (const link of moduleLinks(source)) {
      const target = resolveSpecifier(file, link.specifier, sources)
      if (target === null || target === file) continue
      if (!importers.has(target)) importers.set(target, [])
      importers.get(target).push({ file, link })
    }
  }
  const tests = new Set()
  const fallback = new Set()
  const reached = new Map()
  const reach = (file, locals, all = false) => {
    const entry = reached.get(file) ?? { locals: new Set(), all: false }
    for (const local of locals) entry.locals.add(local)
    entry.all ||= all
    reached.set(file, entry)
  }
  const done = new Map()
  const queue = []
  const enqueue = (file, names) => {
    if (names === null) return fallback.add(file)
    const seen = done.get(file) ?? new Set()
    const fresh = names.filter((name) => !seen.has(name))
    if (fresh.length === 0) return
    for (const name of fresh) seen.add(name)
    done.set(file, seen)
    queue.push({ file, names: new Set(fresh) })
  }
  for (const { file, names } of changed) enqueue(file, names)

  while (queue.length > 0) {
    const { file, names } = queue.shift()
    for (const { file: importer, link } of importers.get(file) ?? []) {
      const used = link.names.filter(({ imported }) => names.has(imported))
      const reaches = link.kind === 'whole' || link.kind === 'reexport-all' || used.length > 0
      if (!reaches || stopAt.has(importer)) continue
      if (isTestFile(importer)) {
        tests.add(importer)
        continue
      }
      if (link.kind === 'reexport') enqueue(importer, used.map(({ local }) => local))
      else if (link.kind === 'reexport-all') enqueue(importer, [...names])
      else if (link.kind === 'whole' && link.names.length === 0) {
        reach(importer, [], true)
        enqueue(importer, affectedExports(sources.get(importer), { all: true }))
      }
      else {
        const locals = link.kind === 'whole' ? link.names.map(({ local }) => local) : used.map(({ local }) => local)
        reach(importer, locals)
        enqueue(importer, affectedExports(sources.get(importer), { locals }))
      }
    }
  }
  return { tests: [...tests], fallback: [...fallback], reached }
}
