// Renames the database routines the app calls from their old names to the new `fc_/sp_` names, using the mapping table
// docs/backend-migration/routine-mapping.csv (docs/plans/v1-db-adoption-wbs.md, WP 1.4 and 1.5).
//
// It does NOT replace bare text. A mention of an old name is renamed only when its form says it is a routine name:
//   quoted   the whole string literal is the name:  rpc('my_roles'), 'my_roles'
//   url      the name follows `rpc/` or `rpc\/` (a request address or a regex of one)
//   key      a mock keyed by the name in a test or e2e file:  my_roles: () => ...
//   alt      one alternative inside a regex of request addresses:  rpc\/(a|b|c)
//   regex    the whole regex literal is the name:  /my_roles/
//   text     inside a string (an error message, a test title)
//   comment  inside a comment
// Two old names are also ordinary words in this code base (`notify` is a method, `is_super_admin` is a data field) and are never renamed
// in any other form. Any other mention is REFUSED: the script lists it, changes nothing in that file and exits with status 1.
//
//   node scripts/rename-routines.mjs                  dry run over the default folders: prints a summary and a sample of changes
//   node scripts/rename-routines.mjs --write          writes the files (only when nothing is refused)
//   node scripts/rename-routines.mjs --show 5 path... sample size per rule; paths replace the default folders
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const MAPPING_FILE = join(ROOT, 'docs/backend-migration/routine-mapping.csv')
const DEFAULT_PATHS = ['apps/web/src', 'apps/web/e2e', 'apps/web/tests', 'supabase/functions']
const EXTENSIONS = /\.(ts|tsx|mts|mjs|js|json)$/
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', '.vite', 'coverage'])
/** Old names that are also ordinary words here: never renamed unless the form is `quoted` or `url`. */
const WORDS = new Set(['notify', 'is_super_admin'])
/** `notify` is a plain English verb in comments, so even a comment keeps it. */
const KEPT_IN_COMMENTS = new Set(['notify'])

/** Reads `old_name,schema,new_name,...` rows into a Map old -> new. */
export function readMapping(csv) {
  const [header, ...lines] = csv.trim().split('\n')
  const columns = header.split(',')
  const oldAt = columns.indexOf('old_name')
  const newAt = columns.indexOf('new_name')
  if (oldAt < 0 || newAt < 0) throw new Error('the mapping needs the columns old_name and new_name')
  const mapping = new Map()
  for (const line of lines) {
    const cells = line.split(',')
    mapping.set(cells[oldAt], cells[newAt])
  }
  return mapping
}

function namePattern(mapping) {
  const names = [...mapping.keys()].sort((a, b) => b.length - a.length).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`(?<![A-Za-z0-9_])(${names.join('|')})(?![A-Za-z0-9_])`, 'g')
}

/** True when `index` of `line` lies inside a quoted string (single-line scan with escapes). */
function insideString(line, index) {
  let quote = null
  for (let i = 0; i < index; i += 1) {
    const char = line[i]
    if (quote !== null) {
      if (char === '\\') i += 1
      else if (char === quote) quote = null
    } else if (char === "'" || char === '"' || char === '`') quote = char
  }
  return quote !== null
}

function insideComment(line, index) {
  const trimmed = line.trimStart()
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return true
  const marker = line.indexOf(' //')
  return marker >= 0 && marker < index && !insideString(line, marker + 1)
}

/** The form of the mention at `start`..`end`, or null when it is not one the script knows. */
export function classify(line, start, end, name, filePath) {
  const before = line.slice(0, start)
  const after = line.slice(end)
  if (/rpc\\?\/$/.test(before)) return 'url'
  const quote = before.at(-1)
  if ((quote === "'" || quote === '"' || quote === '`') && after[0] === quote) return 'quoted'
  if (WORDS.has(name) && !(insideComment(line, start) && !KEPT_IN_COMMENTS.has(name))) return 'keep'
  if (insideComment(line, start)) return 'comment'
  const isTestFile = /(\.test\.|[\\/]e2e[\\/]|[\\/]tests[\\/])/.test(filePath)
  if (isTestFile && /^\s*$/.test(before.replace(/[{,]\s*$/, '')) && /^\s*:\s*(\(|async\b|function\b)/.test(after)) return 'key'
  if (/^\s*[{,]?\s*$/.test(before) && /^\s*:\s*(\(|async\b|function\b)/.test(after) && isTestFile) return 'key'
  if (/[(|]$/.test(before) && /^[|)]/.test(after) && /rpc/.test(line)) return 'alt'
  if (before.at(-1) === '/' && after[0] === '/' && !insideString(line, start)) return 'regex'
  if (insideString(line, start)) return 'text'
  return null
}

/**
 * Renames the mentions in one file's text.
 * @returns {{ text: string, changes: { line: number, rule: string, from: string, to: string }[], refused: { line: number, name: string, snippet: string }[], kept: { line: number, name: string }[] }}
 */
export function renameText(text, filePath, mapping) {
  const pattern = namePattern(mapping)
  const changes = []
  const refused = []
  const kept = []
  const lines = text.split('\n').map((line, index) => {
    let result = ''
    let last = 0
    for (const match of line.matchAll(pattern)) {
      const name = match[1]
      const start = match.index
      const end = start + name.length
      const rule = classify(line, start, end, name, filePath)
      if (rule === null) {
        refused.push({ line: index + 1, name, snippet: line.trim().slice(0, 140) })
        continue
      }
      if (rule === 'keep') {
        kept.push({ line: index + 1, name })
        continue
      }
      if (rule === 'comment' && KEPT_IN_COMMENTS.has(name)) continue
      result += line.slice(last, start) + mapping.get(name)
      last = end
      changes.push({ line: index + 1, rule, from: name, to: mapping.get(name) })
    }
    return result + line.slice(last)
  })
  return { text: lines.join('\n'), changes, refused, kept }
}

function* files(path) {
  const stat = statSync(path)
  if (stat.isFile()) {
    if (EXTENSIONS.test(path)) yield path
    return
  }
  for (const entry of readdirSync(path)) {
    if (SKIPPED_DIRECTORIES.has(entry) || entry.endsWith('.gen.ts')) continue
    yield* files(join(path, entry))
  }
}

function main(argv) {
  const write = argv.includes('--write')
  const showAt = argv.indexOf('--show')
  const show = showAt >= 0 ? Number(argv[showAt + 1]) : 3
  const paths = argv.filter((arg, index) => !arg.startsWith('--') && argv[index - 1] !== '--show')
  const mapping = readMapping(readFileSync(MAPPING_FILE, 'utf8'))
  const results = []
  for (const path of paths.length > 0 ? paths : DEFAULT_PATHS) {
    for (const file of files(join(ROOT, path))) {
      const source = readFileSync(file, 'utf8')
      const result = renameText(source, relative(ROOT, file).split(sep).join('/'), mapping)
      if (result.changes.length > 0 || result.refused.length > 0 || result.kept.length > 0) results.push({ file: relative(ROOT, file), source, ...result })
    }
  }
  const byRule = {}
  for (const { changes } of results) for (const change of changes) byRule[change.rule] = (byRule[change.rule] ?? 0) + 1
  const refused = results.flatMap(({ file, refused: list }) => list.map((item) => ({ file, ...item })))
  const kept = results.flatMap(({ file, kept: list }) => list.map((item) => ({ file, ...item })))
  const changedFiles = results.filter(({ changes }) => changes.length > 0)
  console.log(`${write ? 'WRITE' : 'DRY RUN'}: ${changedFiles.reduce((sum, { changes }) => sum + changes.length, 0)} renames in ${changedFiles.length} files`)
  for (const [rule, count] of Object.entries(byRule).sort()) console.log(`  ${rule.padEnd(8)} ${count}`)
  console.log(`kept as they are (ordinary words): ${kept.length}`)
  for (const item of kept) console.log(`  ${item.file}:${item.line}  ${item.name}`)
  console.log(`refused: ${refused.length}`)
  for (const item of refused) console.log(`  ${item.file}:${item.line}  ${item.name}  | ${item.snippet}`)
  if (!write) {
    for (const rule of Object.keys(byRule).sort()) {
      console.log(`\nsample, rule "${rule}":`)
      let shown = 0
      for (const { file, source, changes } of changedFiles) {
        for (const change of changes.filter((item) => item.rule === rule)) {
          if (shown >= show) break
          console.log(`  ${file}:${change.line}  ${change.from} -> ${change.to}`)
          console.log(`    ${source.split('\n')[change.line - 1].trim().slice(0, 150)}`)
          shown += 1
        }
      }
    }
  }
  if (refused.length > 0) {
    console.error('\nNothing written: refused mentions need a decision (add a rule, or fix them by hand).')
    return 1
  }
  if (write) for (const { file, text } of changedFiles) writeFileSync(join(ROOT, file), text)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
