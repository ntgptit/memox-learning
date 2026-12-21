#!/usr/bin/env node
// Exports nobody imports outside tests (WP 24.2u). An export that only a test reads is dead code that still costs reading, typing and upkeep.
// What it checks: the public face of each business module (apps/web/src/features/*/index.ts) and every export defined in apps/web/src/shared/lib,
// shared/hooks and shared/ui. A name counts as used when a non-test file imports it, straight or through any chain of barrels (`export { a } from`,
// `import { a } from './a'; export { a }`, `export * from`, renames), types included. A whole-module use (`import * as`, a side-effect import,
// `import()`) uses every export. Every name of `export const a = 1, b = 2` and of `export const { c, d } = …` is an export of its own; a name
// written only in a comment, a string or a regular expression is no use.
// Where it looks for users: every .ts/.tsx/.mjs/.js file of apps/web (src, config files) and scripts/, minus tests (`*.test.*`, `*.spec.*`,
// apps/web/e2e, apps/web/tests). It reads source with regular expressions, not a parser; each limit has a test.
// Exempt names live in scripts/orphan-exports-allow.mjs (ALLOW), one { file, name, reason } each; the reason is required.
// An orphan is dead when its own file does not use it either; one its file still uses is only an export kept for tests: it is counted, never
// fails, and --internal lists it. A feature index's re-export is never used by its own file, so an unused one is always dead.
//   node scripts/orphan-exports.mjs              report dead exports (allowed ones counted) and allow entries that are no longer needed
//   node scripts/orphan-exports.mjs --check      exit 1 when a dead export is not in the allow list, an allow entry has no reason or is no longer
//                                                needed (stale), or a feature's index.ts has `export *` (its names cannot be checked)
//   node scripts/orphan-exports.mjs --internal   also list the exports used only inside their own file
//   --root <dir>                              read another checkout (a directory holding apps/web)
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ALLOW_FILE = 'scripts/orphan-exports-allow.mjs'
const SOURCE = /\.(?:[cm]?[jt]sx?)$/
const IDENT = '[A-Za-z_$][\\w$]*'
const DECLARATION = new RegExp(`^export\\s+(default\\s+)?(?:declare\\s+)?(?:async\\s+)?(?:abstract\\s+)?(?:function\\*?|class|type|interface|enum)\\s+(${IDENT})`, 'gm')
const VARIABLE = /^export\s+(?:declare\s+)?(?:const|let|var)\s+/gm
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '.jsx', '/index.ts', '/index.tsx', '/index.js']

export const isTest = (path) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(path) || /^apps\/web\/(e2e|tests)\//.test(path)

/** Whether `path` is one whose exports are checked: a feature's index.ts, or a file of shared/lib, shared/hooks, shared/ui. */
export const isChecked = (path) =>
  !isTest(path) && (/^apps\/web\/src\/features\/[^/]+\/index\.ts$/.test(path) || /^apps\/web\/src\/shared\/(lib|hooks|ui)\/.+\.tsx?$/.test(path))

/** `{ a, b as c, type T }` → [{ imported: 'a', exported: 'a' }, { imported: 'b', exported: 'c' }, { imported: 'T', exported: 'T' }]. */
function names(list) {
  return list
    .replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
    .split(',')
    .map((item) => item.trim().replace(/^type\s+/, ''))
    .filter((item) => item !== '')
    .map((item) => {
      const [imported, exported = imported] = item.split(/\s+as\s+/)
      return { imported, exported }
    })
}

/**
 * What one source file says about modules. `own`: exports it defines ({ name, line }); `reexports`: { specifier, imported, exported, line }
 * (imported '*' with exported '*' for `export * from`); `uses`: { specifier, names } where names null means the whole module.
 */
export function readModule(source) {
  const lineOf = (index) => source.slice(0, index).split('\n').length
  const own = []
  const reexports = []
  const uses = []
  for (const match of source.matchAll(DECLARATION)) own.push({ name: match[1] === undefined ? match[2] : 'default', line: lineOf(match.index) })
  for (const match of source.matchAll(VARIABLE)) for (const name of variableNames(source, match.index + match[0].length)) own.push({ name, line: lineOf(match.index) })
  const imports = new Map() // local name → { specifier, imported }
  for (const match of source.matchAll(/^\s*import\s+(?:type\s+)?([\w$]+\s*,?\s*)?(\{[^}]*\}|\*\s+as\s+[\w$]+)?\s*from\s+['"]([^'"]+)['"]/gm)) {
    if (match[1] !== undefined) imports.set(match[1].replace(/[\s,]/g, ''), { specifier: match[3], imported: 'default' })
    if (match[2]?.startsWith('*')) imports.set(match[2].replace(/^\*\s+as\s+/, ''), { specifier: match[3], imported: '*' })
    else if (match[2] !== undefined) for (const { imported, exported } of names(match[2].slice(1, -1))) imports.set(exported, { specifier: match[3], imported })
  }
  const code = codeOnly(source)
  const passedOn = new Set() // imported names this file only hands on (`import { a } from './a'; export { a }`): a re-export, not a use
  for (const match of source.matchAll(/^export\s+default\s+(?!(?:async\s+)?(?:function\*?|class)\s+[A-Za-z_$])/gm)) own.push({ name: 'default', line: lineOf(match.index) })
  for (const match of source.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}\s*(?:from\s+['"]([^'"]+)['"])?/gm)) {
    for (const { imported, exported } of names(match[1])) {
      const from = match[2] === undefined ? imports.get(imported) : { specifier: match[2], imported }
      if (from === undefined) own.push({ name: exported, line: lineOf(match.index), listed: true })
      else {
        reexports.push({ specifier: from.specifier, imported: from.imported, exported, line: lineOf(match.index) })
        if (match[2] === undefined && mentions(code, imported) <= 2) passedOn.add(imported)
      }
    }
  }
  for (const match of source.matchAll(/^export\s+\*\s+(?:as\s+([\w$]+)\s+)?from\s+['"]([^'"]+)['"]/gm)) {
    reexports.push({ specifier: match[2], imported: '*', exported: match[1] ?? '*', line: lineOf(match.index) })
  }
  for (const match of source.matchAll(/^\s*import\s+(?:type\s+)?([\w$]+\s*,?\s*)?(\{[^}]*\}|\*\s+as\s+[\w$]+)?\s*from\s+['"]([^'"]+)['"]/gm)) {
    if (match[2]?.startsWith('*')) {
      if (!passedOn.has(match[2].replace(/^\*\s+as\s+/, ''))) uses.push({ specifier: match[3], names: null })
    } else {
      const imported = match[2] === undefined ? [] : names(match[2].slice(1, -1)).filter((item) => !passedOn.has(item.exported)).map((item) => item.imported)
      if (match[1] !== undefined && !passedOn.has(match[1].replace(/[\s,]/g, ''))) imported.push('default')
      uses.push({ specifier: match[3], names: imported })
    }
  }
  for (const match of source.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)) uses.push({ specifier: match[1], names: null })
  for (const match of source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) uses.push({ specifier: match[1], names: null })
  own.sort((a, b) => a.line - b.line)
  return { own, reexports, uses }
}

/** The known file a specifier points to from `from` (`@/` is apps/web/src), or null for a package or an unknown file. */
export function resolveSpecifier(from, specifier, known) {
  let base
  if (specifier.startsWith('@/')) base = `apps/web/src/${specifier.slice(2)}`
  else if (specifier.startsWith('.')) base = posix.normalize(posix.join(posix.dirname(from), specifier))
  else return null
  return EXTENSIONS.map((extension) => `${base}${extension}`).find((path) => known.has(path)) ?? null
}

/**
 * The orphan exports of `files` (Map of repo path → source): [{ file, name, line }], sorted. Only checked files are reported; a name re-exported
 * by a shared barrel is reported at its definition, a name of a feature's index.ts at the index (that line is the one to delete).
 */
export function findOrphans(files) {
  const modules = new Map([...files].map(([path, source]) => [path, readModule(source)]))
  const known = new Set(files.keys())
  const direct = new Map() // file → Set of names a non-test file imports ('*' = all)
  const barrels = new Map() // file → [{ barrel, imported, exported }]
  const mark = (file, name) => {
    if (!direct.has(file)) direct.set(file, new Set())
    direct.get(file).add(name)
  }
  for (const [path, module] of modules) {
    if (isTest(path)) continue
    for (const use of module.uses) {
      const target = resolveSpecifier(path, use.specifier, known)
      if (target === null || target === path) continue
      if (use.names === null) mark(target, '*')
      else for (const name of use.names) mark(target, name)
    }
    for (const reexport of module.reexports) {
      const target = resolveSpecifier(path, reexport.specifier, known)
      if (target === null) continue
      if (!barrels.has(target)) barrels.set(target, [])
      barrels.get(target).push({ barrel: path, imported: reexport.imported, exported: reexport.exported })
    }
  }
  const memo = new Map()
  const used = (file, name, seen = new Set()) => {
    const key = `${file}\0${name}`
    if (memo.has(key)) return memo.get(key)
    if (seen.has(key)) return false
    seen.add(key)
    const users = direct.get(file)
    let result = users !== undefined && (users.has('*') || users.has(name))
    for (const link of barrels.get(file) ?? []) {
      if (result) break
      if (link.imported === '*' && link.exported === '*') {
        const shadowed = modules.get(link.barrel).own.some((item) => item.name === name)
        result = !shadowed && name !== 'default' && used(link.barrel, name, seen)
      } else if (link.imported === '*') result = used(link.barrel, link.exported, seen)
      else if (link.imported === name) result = used(link.barrel, link.exported, seen)
    }
    memo.set(key, result)
    return result
  }
  const orphans = []
  for (const [path, module] of modules) {
    if (!isChecked(path)) continue
    const isFeatureIndex = /\/features\/[^/]+\/index\.ts$/.test(path)
    const seen = new Set()
    const code = codeOnly(files.get(path))
    const report = (name, line, declarations) => {
      if (seen.has(name)) return
      seen.add(name)
      if (used(path, name)) return
      const local = name !== 'default' && mentions(code, name) > declarations
      orphans.push({ file: path, name, line, local })
    }
    for (const item of module.own) report(item.name, item.line, item.listed ? 2 : 1)
    if (isFeatureIndex) for (const item of module.reexports) if (item.exported !== '*') report(item.exported, item.line, Infinity)
  }
  return orphans.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
}

/**
 * The source with comments, the text of strings and templates (not their `${…}`) and regular expressions blanked out, so a name written only
 * there does not count as a use. A `/` starts a regular expression where a value is expected (after `(`, `,`, `=`, an operator, a keyword…).
 */
export function codeOnly(source) {
  let out = ''
  const stack = [] // template literals whose `${` we are inside: the brace depth to return at
  let depth = 0
  let previous = '' // the last significant character written
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    const next = source[i + 1]
    if (char === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1
      out += '\n'
      continue
    }
    if (char === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      i = end === -1 ? source.length : end + 1
      out += ' '
      continue
    }
    if (char === '/' && (previous === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(previous) || /\b(?:return|typeof|case|in|of)\s*$/.test(out))) {
      let inClass = false
      for (i += 1; i < source.length && source[i] !== '\n'; i += 1) {
        if (source[i] === '\\') i += 1
        else if (source[i] === '[') inClass = true
        else if (source[i] === ']') inClass = false
        else if (source[i] === '/' && !inClass) break
      }
      out += '/ /'
      previous = '/'
      continue
    }
    if (char === "'" || char === '"' || (char === '`') || (char === '}' && stack.length > 0 && stack[stack.length - 1] === depth)) {
      if (char === '}') stack.pop()
      const quote = char === '}' ? '`' : char
      for (i += 1; i < source.length; i += 1) {
        if (source[i] === '\\') i += 1
        else if (source[i] === quote) break
        else if (quote === '`' && source[i] === '$' && source[i + 1] === '{') {
          stack.push(depth)
          i += 1
          break
        }
        else if (quote !== '`' && source[i] === '\n') break
      }
      out += `${quote} ${quote}`
      previous = quote
      continue
    }
    if (char === '{') depth += 1
    if (char === '}') depth -= 1
    out += char
    if (!/\s/.test(char)) previous = char
  }
  return out
}

/**
 * The names an exported `const`/`let`/`var` statement declares, read from just after the keyword: every declarator of `a = 1, b = 2` and
 * every binding of a pattern (`{ a, b: c, ...d }`, `[e, , f]`).
 */
export function variableNames(source, start) {
  const parts = []
  let depth = 0
  let part = ''
  for (let i = start; i < source.length; i += 1) {
    const char = source[i]
    if ('([{'.includes(char)) depth += 1
    if (')]}'.includes(char)) depth -= 1
    if (depth === 0 && (char === ';' || (char === '\n' && !/[,=]\s*$/.test(part) && !/^\s*$/.test(source.slice(i + 1, i + 2))))) break
    if (depth === 0 && char === ',') {
      parts.push(part)
      part = ''
    } else part += char
  }
  parts.push(part)
  return parts.flatMap((declarator) => {
    const text = declarator.trim()
    if (text.startsWith('{') || text.startsWith('[')) return patternNames(text.slice(0, closingIndex(text) + 1))
    const name = new RegExp(`^(${IDENT})\\s*(?:[:=]|!|$)`).exec(text)
    return name === null ? [] : [name[1]]
  })
}

function closingIndex(text) {
  let depth = 0
  for (let i = 0; i < text.length; i += 1) {
    if ('([{'.includes(text[i])) depth += 1
    if (')]}'.includes(text[i])) depth -= 1
    if (depth === 0) return i
  }
  return text.length - 1
}

/** The names a destructuring pattern binds: `{ a, b: c, d = 1, ...e }` → a, c, d, e; `[f, , g]` → f, g; nested patterns are followed. */
function patternNames(pattern) {
  const inner = pattern.slice(1, -1)
  const items = []
  let depth = 0
  let item = ''
  for (const char of inner) {
    if ('([{'.includes(char)) depth += 1
    if (')]}'.includes(char)) depth -= 1
    if (depth === 0 && char === ',') {
      items.push(item)
      item = ''
    } else item += char
  }
  items.push(item)
  return items.flatMap((raw) => {
    let text = raw.trim().replace(/^\.\.\./, '')
    if (text === '') return []
    if (pattern.startsWith('{')) {
      const colon = text.search(/:(?![^{[]*[}\]])/)
      if (colon !== -1) text = text.slice(colon + 1).trim()
    }
    if (text.startsWith('{') || text.startsWith('[')) return patternNames(text.slice(0, closingIndex(text) + 1))
    const name = new RegExp(`^(${IDENT})`).exec(text)
    return name === null ? [] : [name[1]]
  })
}

/** How often `name` appears as an identifier (not as `x.name`, not inside a longer name). */
export const mentions = (code, name) => [...code.matchAll(new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g'))].length

/** `export *` in a feature's index.ts: its public names cannot be listed, so the check cannot see them. [{ file, line }] */
export function featureStars(files) {
  return [...files]
    .filter(([path]) => /^apps\/web\/src\/features\/[^/]+\/index\.ts$/.test(path))
    .flatMap(([path, source]) => readModule(source).reexports.filter((item) => item.imported === '*' && item.exported === '*').map((item) => ({ file: path, line: item.line })))
}

/** Splits orphans by the allow list: { fresh, allowed, stale, unreasoned }. */
export function applyAllowList(orphans, allow) {
  const key = (item) => `${item.file}#${item.name}`
  const allowed = new Map(allow.map((entry) => [key(entry), entry]))
  const found = new Set(orphans.map(key))
  return {
    fresh: orphans.filter((item) => !allowed.has(key(item))),
    allowed: orphans.filter((item) => allowed.has(key(item))),
    stale: allow.filter((entry) => !found.has(key(entry))),
    unreasoned: allow.filter((entry) => typeof entry.reason !== 'string' || entry.reason.trim() === ''),
  }
}

function walk(root, dir, out) {
  const full = join(root, dir)
  if (!existsSync(full)) return
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.') || entry.name === 'dist' || entry.name.startsWith('dist-')) continue
    const path = posix.join(dir, entry.name)
    if (entry.isDirectory()) walk(root, path, out)
    else if (SOURCE.test(entry.name) && !entry.name.endsWith('.d.ts')) out.set(path, readFileSync(join(root, path), 'utf8'))
  }
}

export function readSources(root) {
  const files = new Map()
  walk(root, 'apps/web/src', files)
  walk(root, 'scripts', files)
  for (const entry of readdirSync(join(root, 'apps/web'), { withFileTypes: true })) {
    if (entry.isFile() && SOURCE.test(entry.name)) files.set(`apps/web/${entry.name}`, readFileSync(join(root, 'apps/web', entry.name), 'utf8'))
  }
  return files
}

async function main(argv) {
  const rootIndex = argv.indexOf('--root')
  const root = rootIndex === -1 ? REPO : resolve(argv[rootIndex + 1])
  const allowPath = join(root, ALLOW_FILE)
  const allow = existsSync(allowPath) ? ((await import(pathToFileURL(allowPath).href)).ALLOW ?? []) : []
  const files = readSources(root)
  const stars = featureStars(files)
  const orphans = findOrphans(files)
  const internal = orphans.filter((item) => item.local)
  const { fresh, allowed, stale, unreasoned } = applyAllowList(orphans.filter((item) => !item.local), allow)
  const line = (item) => `  ${item.file}:${item.line}  ${item.name}`
  if (argv.includes('--internal')) console.log(`exported but used only inside its own file (and by tests) (${internal.length}): not dead, the export may be dropped\n${internal.map(line).join('\n')}`)
  else if (internal.length > 0) console.log(`exported but used only inside its own file (and by tests): ${internal.length} (list them with --internal; never fails)`)
  if (fresh.length > 0) console.log(`orphan exports (${fresh.length}): no non-test file imports them and their own file does not use them; delete the export, or add it to ${ALLOW_FILE} with a reason\n${fresh.map(line).join('\n')}`)
  if (allowed.length > 0) console.log(`allowed (${allowed.length}): orphans kept by ${ALLOW_FILE}`)
  if (stars.length > 0) console.log(`export * in a feature index (${stars.length}): list the names (\`export { a, b } from\`) so their use can be checked\n${stars.map((item) => `  ${item.file}:${item.line}`).join('\n')}`)
  if (stale.length > 0) console.log(`allow entries no longer needed (${stale.length}): the export is used or gone; remove the entry from ${ALLOW_FILE}\n${stale.map((entry) => `  ${entry.file}  ${entry.name}`).join('\n')}`)
  if (unreasoned.length > 0) console.log(`allow entries without a reason (${unreasoned.length})\n${unreasoned.map((entry) => `  ${entry.file}  ${entry.name}`).join('\n')}`)
  if (fresh.length === 0 && unreasoned.length === 0 && stale.length === 0 && stars.length === 0) console.log(`orphan exports: none outside the allow list (${relative(process.cwd(), root) || '.'})`)
  if (argv.includes('--check') && (fresh.length > 0 || unreasoned.length > 0 || stale.length > 0 || stars.length > 0)) process.exitCode = 1
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
