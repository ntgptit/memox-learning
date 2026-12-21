#!/usr/bin/env node
// Message ids of apps/web/src/l10n/messages/*.ts that no code uses (WP 24.3). Read only by default; prints four groups:
//   unused      no file writes the id as a string and no template or concatenation outside tests can build it: safe to delete, in every locale block (`vi`, `en`, `ko`)
//   dynamic     not written anywhere, but a built id can be it (`t(\`study.step.${step}\`)`, `${base}.title`, `'deck.' + x`): kept, check by hand
//   kept        no code uses it yet, but a KEEP entry below keeps it for planned work (with its reason): never unused, never deleted
//   test-only   written only in test files: kept, check by hand. A test that names an id does not show it to anyone, but deleting the id
//               would break that test, so the choice (delete both, or keep) is left to a person.
// Where it looks: every .ts/.tsx/.mjs/.js file of apps/web/src (tests, /dev and the showcase included; the area files themselves excluded),
// apps/web/tests and apps/web/e2e. An id passed through a variable or a map (`t(LABEL[x])` with `LABEL = { a: 'x.y' }`, `{ labelKey: 'x.y' }`)
// is written as a string somewhere, so it counts as used. It also lists the templates passed to t() that it cannot read (`${a}.${b}`).
// Known limits (each has a test): a suffix concatenation (`x + '.title'`) is not read as a builder, and a template with no fixed text is
// reported only when it is written right inside `t(`.
//   node scripts/unused-messages.mjs            report
//   node scripts/unused-messages.mjs --check    exit 1 only when the unused group is not empty (dynamic, kept and test-only never fail)
//   node scripts/unused-messages.mjs --fix      delete the unused ids from both locales of their area file, then report
//   --root <dir>                                read another checkout (a directory holding apps/web), e.g. a `git archive` of another branch
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** The ids of one locale block (`export const vi = {` … `}`) of an area file, in order. */
export function keysOf(source, locale) {
  const start = source.search(new RegExp(`^export const ${locale}\\b[^=]*= \\{`, 'm'))
  if (start === -1) return []
  const end = source.indexOf('\n}', start)
  const block = source.slice(start, end === -1 ? undefined : end)
  return [...block.matchAll(/^\s+'([^']+)':/gm)].map((match) => match[1])
}

const isTest = (path) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(path) || /(^|\/)(tests|e2e)\//.test(path)
const lineOf = (text, index) => text.slice(0, index).split('\n').length

/**
 * What the sources say about ids: every dotted string literal ('a.b', "a.b", `a.b` without ${}), the templates and concatenations that build an
 * id from fixed text (as a RegExp of the ids they can make), and the templates with no fixed text to go on.
 * `files`: [{ path, text }].
 */
export function referencesOf(files) {
  const literals = new Map() // id → Set of paths
  const patterns = [] // { regex, source, where }
  const opaque = [] // { source, where }
  const addLiteral = (id, path) => {
    if (!literals.has(id)) literals.set(id, new Set())
    literals.get(id).add(path)
  }
  for (const { path, text } of files) {
    // Any quoted text without spaces that holds a dot: ids carry ':' and other signs ('deck.list.sort.name:asc').
    for (const match of text.matchAll(/(['"`])([A-Za-z][^'"`\s${}]*\.[^'"`\s${}]*)\1/g)) addLiteral(match[2], path)
    for (const match of text.matchAll(/`([^`]*\$\{[^`]*)`/g)) {
      const parts = match[1].split(/\$\{[^}]*\}/)
      const where = `${path}:${lineOf(text, match.index)}`
      // Only templates whose fixed text looks like part of an id ("study.step.", ".title"); `${a}.${b}` has none.
      if (!parts.some((part) => /[A-Za-z]\w*\.|\.[A-Za-z]\w*/.test(part)) || /\s/.test(parts.join(''))) {
        if (/\bt\($/.test(text.slice(Math.max(0, match.index - 3), match.index))) opaque.push({ source: `\`${match[1]}\``, where })
        continue
      }
      const regex = new RegExp(`^${parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+')}$`)
      patterns.push({ regex, source: `\`${match[1]}\``, where })
    }
    for (const match of text.matchAll(/(['"])([A-Za-z][\w-]*(?:\.[\w-]+)*\.)\1\s*\+/g)) {
      patterns.push({ regex: new RegExp(`^${match[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.+$`), source: `'${match[2]}' + …`, where: `${path}:${lineOf(text, match.index)}` })
    }
  }
  return { literals, patterns, opaque }
}

/** Sorts each id into used, unused, dynamic (with the templates that can build it) or test-only (with the tests that name it). */
/**
 * Ids no code uses yet that are kept on purpose, by prefix, each with the reason (an owner or Lead decision). They are reported as "kept":
 * never unused, never deleted by --fix. Remove an entry when its work lands (the ids are then used) or is dropped.
 */
// Empty since 24.2r: the Hangul keyboard of the Fill game is built again and uses study.fill.keyboard.* and study.fill.feedback.* (Lead 2026-12-10).
export const KEEP = []

export function classify(ids, { literals, patterns }, keep = KEEP) {
  const result = { unused: [], dynamic: [], testOnly: [], kept: [] }
  for (const id of ids) {
    const paths = [...(literals.get(id) ?? [])]
    if (paths.some((path) => !isTest(path))) continue
    const builders = patterns.filter((pattern) => !isTest(pattern.where.split(':')[0]) && pattern.regex.test(id))
    if (builders.length > 0) result.dynamic.push({ id, by: builders.map((pattern) => `${pattern.source} (${pattern.where})`) })
    else if (paths.length > 0) result.testOnly.push({ id, by: paths })
    else {
      const reason = keep.find((entry) => id.startsWith(entry.prefix))?.reason
      if (reason === undefined) result.unused.push(id)
      else result.kept.push({ id, reason })
    }
  }
  return result
}

/** The area file without the given ids, in both locales: each entry from its key line to the line that ends it (`,` at the end). */
export function withoutKeys(source, ids) {
  const drop = new Set(ids)
  const lines = source.split('\n')
  const kept = []
  for (let index = 0; index < lines.length; index += 1) {
    const key = /^\s+'([^']+)':/.exec(lines[index])?.[1]
    if (key === undefined || !drop.has(key)) {
      kept.push(lines[index])
      continue
    }
    while (index < lines.length && !/,\s*(\/\/.*)?$/.test(lines[index])) index += 1
  }
  return kept.join('\n')
}

/** A path with "/" separators: the sources are matched and printed as repo paths on every platform (defect 2026-12-12-gate-spawn-fails-on-windows). */
const posix = (path) => path.replaceAll('\\', '/')

function walk(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(path)
    return /\.(ts|tsx|mjs|js)$/.test(entry.name) ? [path] : []
  })
}

/** Runs the check on the checkout at `root`; returns the exit code. `log` receives each printed line. */
export function run(argv, { root = REPO, log = console.log } = {}) {
  const started = performance.now()
  const src = join(root, 'apps/web/src')
  const messages = join(src, 'l10n/messages')
  const areas = readdirSync(messages).filter((name) => name.endsWith('.ts') && !name.includes('.test.')).map((name) => join(messages, name))
  const sources = [...walk(src), ...walk(join(root, 'apps/web/tests')), ...walk(join(root, 'apps/web/e2e'))]
    .filter((path) => !posix(path).startsWith(`${posix(messages)}/`) || path.includes('.test.'))
    .map((path) => ({ path: posix(relative(root, path)), text: readFileSync(path, 'utf8') }))
  const references = referencesOf(sources)
  const byArea = new Map(areas.map((path) => [path, readFileSync(path, 'utf8')]))
  const ids = [...byArea.values()].flatMap((text) => keysOf(text, 'vi'))
  const { unused, dynamic, testOnly, kept } = classify(ids, references)
  const fix = argv.includes('--fix')
  /** Where an id is declared: its area file and the line of its `vi` entry. */
  const declared = (id) => {
    for (const [path, text] of byArea) {
      const index = text.indexOf(`  '${id}':`)
      if (index !== -1) return `${posix(relative(root, path))}:${lineOf(text, index)}`
    }
    return '?'
  }

  if (fix && unused.length > 0) {
    for (const [path, text] of byArea) {
      const own = keysOf(text, 'vi').filter((id) => unused.includes(id))
      if (own.length > 0) writeFileSync(path, withoutKeys(text, own))
    }
  }

  log(`unused-messages: ${ids.length} ids, ${unused.length} unused${fix && unused.length > 0 ? ' (deleted)' : ''}, ${dynamic.length} maybe built at run time, ${testOnly.length} named only in tests, ${kept.length} kept on purpose (${Math.round(performance.now() - started)} ms)`)
  for (const id of unused) log(`  unused     ${id}  (${declared(id)}): no file writes it and no template builds it`)
  for (const { id, by } of dynamic) log(`  dynamic    ${id}  ← ${by.join('; ')}`)
  for (const { id, by } of testOnly) log(`  test-only  ${id}  ← ${by.join(', ')}`)
  for (const { id, reason } of kept) log(`  kept       ${id}  (${reason})`)
  for (const { source, where } of references.opaque) log(`  unreadable template ${source} at ${where}: it could build any id`)
  const failed = argv.includes('--check') && unused.length > 0 && !fix
  if (failed) {
    log(`unused-messages: ${unused.length} id(s) no code uses. Delete each from every locale block of its area file (node scripts/unused-messages.mjs --fix does it),`)
    log('  or, if the id is in use, write it as a string where it is used (a map of ids, not a template), so it can be found.')
  }
  return failed ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2)
  const at = argv.indexOf('--root')
  process.exitCode = run(argv, at === -1 ? {} : { root: resolve(argv[at + 1]) })
}
