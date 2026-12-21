#!/usr/bin/env node
// Compares the migration history of a Supabase project with the files of supabase/migrations (docs/runbooks/production.md §1).
// MCP apply_migration records the time of applying as `version`, not the version of the file; a row left like that is applied again by the
// next `supabase db push`. Input is the output of MCP list_migrations saved as JSON ({"migrations":[{"version","name"}]} or a bare array).
// Reads files only: no network, no database.
//   node scripts/migration-history.mjs --check <server.json> [--dir supabase/migrations]   exit 0 when every row matches its file, 1 otherwise
//   node scripts/migration-history.mjs --sql <server.json> [--dir supabase/migrations] [--backup <table>]
//       print one transaction that sets each version to its file. It aborts (nothing changes) when a source row no longer holds its server
//       version, so a stale or already-run file fails loudly; with --backup it first copies the history into supabase_migrations.<table>.
// Exit 2: unreadable or malformed input or arguments. Pairing within a name: equal versions first, the rest in version order.
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const DEFAULT_DIR = fileURLToPath(new URL('../supabase/migrations', import.meta.url))
const VERSION = /^[0-9]+$/
const NAME = /^[a-z0-9_]+$/
const FILE = /^([0-9]+)_(.+)\.sql$/

class InputError extends Error {}

const byVersion = (a, b) => a.version.length - b.version.length || (a.version < b.version ? -1 : a.version > b.version ? 1 : 0)

function assertUniqueVersions(rows, where) {
  const seen = new Map()
  for (const entry of rows) {
    if (seen.has(entry.version)) throw new InputError(`${where}: version ${entry.version} appears twice (${seen.get(entry.version)}, ${entry.name})`)
    seen.set(entry.version, entry.name)
  }
}

/** Rows of list_migrations output, each { version, name } checked to hold only digits / [a-z0-9_], so they are safe inside SQL quotes. Pure. */
export function parseServerHistory(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new InputError(`server history is not valid JSON: ${error.message}`)
  }
  const list = Array.isArray(data) ? data : data?.migrations
  if (!Array.isArray(list)) throw new InputError('server history: expected {"migrations":[{"version","name"}]} or an array of {"version","name"}')
  const rows = list.map((entry, index) => {
    const where = `server history row ${index + 1}`
    if (typeof entry?.version !== 'string' || !VERSION.test(entry.version)) throw new InputError(`${where}: version must be a string of digits, got ${JSON.stringify(entry?.version)}`)
    if (typeof entry.name !== 'string' || !NAME.test(entry.name)) throw new InputError(`${where}: name must match [a-z0-9_]+, got ${JSON.stringify(entry.name)}`)
    return { version: entry.version, name: entry.name }
  })
  assertUniqueVersions(rows, 'server history')
  return rows
}

/** { version, name } of every `<version>_<name>.sql` among the file names; other files are ignored. Pure. */
export function parseFileNames(fileNames) {
  const rows = []
  for (const fileName of fileNames) {
    if (!fileName.endsWith('.sql')) continue
    const match = FILE.exec(fileName)
    if (!match || !NAME.test(match[2])) throw new InputError(`migration file ${fileName}: expected <digits>_<[a-z0-9_]+>.sql`)
    rows.push({ version: match[1], name: match[2] })
  }
  if (rows.length === 0) throw new InputError('no migration file (<digits>_<name>.sql) in the folder: wrong --dir?')
  assertUniqueVersions(rows, 'migration files')
  return rows
}

const groupByName = (rows) => {
  const groups = new Map()
  for (const entry of [...rows].sort(byVersion)) groups.set(entry.name, [...(groups.get(entry.name) ?? []), entry.version])
  return groups
}

/** Pairs of one name: equal versions first, then the remaining server and file versions (each in version order) by position. Pure. */
function pairName(name, serverVersions, fileVersions) {
  const matched = serverVersions.filter((version) => fileVersions.includes(version))
  const serverLeft = serverVersions.filter((version) => !matched.includes(version))
  const fileLeft = fileVersions.filter((version) => !matched.includes(version))
  const pairs = matched.map((version) => ({ name, server: version, file: version, kind: 'ok' }))
  for (let index = 0; index < Math.max(serverLeft.length, fileLeft.length); index += 1) {
    const server = serverLeft[index] ?? null
    const file = fileLeft[index] ?? null
    pairs.push({ name, server, file, kind: server === null ? 'file-only' : file === null ? 'server-only' : 'version' })
  }
  return pairs
}

/**
 * Pairs server rows and files by name. Within a name, a row whose version equals a file pairs with it first (`ok`); the rest pair in version
 * order. Each pair is { name, server, file, kind }: kind `ok`, `version` (versions differ), `server-only` or `file-only` (the other side is
 * null). `problems` are the pairs that are not ok, sorted by name. Pure.
 */
export function compareHistory(serverRows, fileRows) {
  const server = groupByName(serverRows)
  const files = groupByName(fileRows)
  const rows = []
  for (const name of [...new Set([...server.keys(), ...files.keys()])].sort()) {
    rows.push(...pairName(name, server.get(name) ?? [], files.get(name) ?? []))
  }
  const problems = rows.filter((pair) => pair.kind !== 'ok')
  return { rows, problems, serverCount: serverRows.length, fileCount: fileRows.length, matches: problems.length === 0 && serverRows.length === fileRows.length }
}

/**
 * Orders the version updates so no update takes a version another row still holds (version is the primary key). A row moves after the row
 * holding its target has moved away. Throws when the holder keeps that version, or when the holders form a cycle (two rows swapping versions).
 */
function orderUpdates(rows, updates) {
  const holderOf = new Map(rows.filter((pair) => pair.server !== null).map((pair) => [pair.server, pair]))
  const waitsFor = new Map()
  for (const update of updates) {
    const holder = holderOf.get(update.file)
    if (!holder || holder === update) continue
    if (holder.kind !== 'version') throw new Error(`target version ${update.file} of ${update.name} is held by ${holder.name}, which keeps it`)
    waitsFor.set(update, holder)
  }
  const ordered = []
  const done = new Set()
  let pending = updates
  while (pending.length > 0) {
    const ready = pending.filter((update) => !waitsFor.has(update) || done.has(waitsFor.get(update)))
    if (ready.length === 0) {
      const [blocked] = pending
      throw new Error(`target version ${blocked.file} of ${blocked.name} is held by ${waitsFor.get(blocked).name}, which waits for it in turn: a cycle no order of updates can break; repair these rows by hand`)
    }
    for (const update of ready) done.add(update)
    ordered.push(...ready)
    pending = pending.filter((update) => !done.has(update))
  }
  return ordered
}

/** A DO block that aborts the transaction unless exactly `count` rows hold one of the (version, name) pairs. Values are checked digits/[a-z0-9_]. */
function expectRows(pairs, message) {
  const values = pairs.map(([version, name]) => `('${version}', '${name}')`).join(', ')
  return [
    'do $$',
    'begin',
    `  if (select count(*) from supabase_migrations.schema_migrations where (version, name) in (values ${values})) <> ${pairs.length} then`,
    `    raise exception 'migration-history: ${message}';`,
    '  end if;',
    'end $$;',
  ]
}

/**
 * One transaction that sets each mismatched version to its file. It first checks that every source row still holds its server version, so a
 * stale or already-run file aborts instead of updating nothing; it ends by checking every row reached its file version. With `backup`, the
 * history is copied into supabase_migrations.<backup> after the first check. Refuses names on one side only and updates no order can apply.
 */
export function repairSql(comparison, { backup } = {}) {
  const oneSided = comparison.problems.filter((pair) => pair.kind !== 'version')
  if (oneSided.length > 0) {
    const list = oneSided.map((pair) => `${pair.name} (${pair.kind === 'server-only' ? `server only, ${pair.server}` : `file only, ${pair.file}`})`)
    throw new Error(`updating versions cannot repair names on one side only: ${list.join(', ')}`)
  }
  const updates = orderUpdates(comparison.rows, comparison.problems)
  if (updates.length === 0) return '-- nothing to repair: every version matches its migration file\n'
  const count = updates.length
  return [
    `-- ${count} update(s) by scripts/migration-history.mjs: set each version to its migration file`,
    'begin;',
    ...expectRows(updates.map((pair) => [pair.server, pair.name]), `expected ${count} row(s) at their server version; the history changed since list_migrations, generate the repair again`),
    ...(backup ? [`create table supabase_migrations.${backup} as table supabase_migrations.schema_migrations;`] : []),
    ...updates.map((pair) => `update supabase_migrations.schema_migrations set version = '${pair.file}' where version = '${pair.server}' and name = '${pair.name}';`),
    ...expectRows(updates.map((pair) => [pair.file, pair.name]), `expected ${count} row(s) at their file version after the updates`),
    'commit;',
    '',
  ].join('\n')
}

/** The --check report: mismatches as a table, then the counts. Pure. */
export function checkReport(comparison) {
  const head = `${comparison.serverCount} server rows, ${comparison.fileCount} files`
  if (comparison.matches) return `${head}: every version matches its migration file\n`
  const count = (kind) => comparison.problems.filter((pair) => pair.kind === kind).length
  const lines = ['| name | server version | file version |', '|---|---|---|', ...comparison.problems.map((pair) => `| ${pair.name} | ${pair.server ?? '-'} | ${pair.file ?? '-'} |`)]
  lines.push('', `${head}: ${count('version')} version mismatch(es), ${count('server-only')} server only, ${count('file-only')} file only`)
  return `${lines.join('\n')}\n`
}

const USAGE = 'usage: node scripts/migration-history.mjs --check|--sql <server.json> [--dir supabase/migrations] [--backup <table>, with --sql]'
const VALUE_FLAGS = new Set(['--check', '--sql', '--dir', '--backup'])

class UsageError extends InputError {
  constructor(message) {
    super(`${message}\n${USAGE}`)
  }
}

/** Flags and their values; a flag given twice, or both --check and --sql, is refused rather than letting the later one win. Pure. */
export function parseArgs(argv) {
  if (argv.length === 1 && argv[0] === '--help') return { help: true }
  const given = new Map()
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index]
    const value = argv[index + 1]
    if (!VALUE_FLAGS.has(flag)) throw new UsageError(`unknown argument ${flag}`)
    if (!value || value.startsWith('--')) throw new UsageError(`${flag} needs a value`)
    if (given.has(flag)) throw new UsageError(`${flag} given twice`)
    given.set(flag, value)
  }
  if (given.has('--check') && given.has('--sql')) throw new UsageError('give only one of --check and --sql')
  const mode = given.has('--check') ? 'check' : given.has('--sql') ? 'sql' : null
  if (!mode) throw new UsageError('missing --check or --sql')
  const backup = given.get('--backup')
  if (backup !== undefined && mode !== 'sql') throw new UsageError('--backup only goes with --sql')
  if (backup !== undefined && (!NAME.test(backup) || backup === 'schema_migrations')) throw new UsageError(`--backup must name a new table, [a-z0-9_]+ and not schema_migrations: ${JSON.stringify(backup)}`)
  return { mode, input: given.get(`--${mode}`), dir: given.get('--dir') ?? DEFAULT_DIR, backup }
}

const readText = (path) => {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    throw new InputError(`cannot read ${path}: ${error.message}`)
  }
}

const readDir = (path) => {
  try {
    return readdirSync(path)
  } catch (error) {
    throw new InputError(`cannot read ${path}: ${error.message}`)
  }
}

function main(argv) {
  try {
    const options = parseArgs(argv)
    if (options.help) {
      process.stdout.write(`${USAGE}\n`)
      return 0
    }
    const comparison = compareHistory(parseServerHistory(readText(options.input)), parseFileNames(readDir(options.dir)))
    if (options.mode === 'check') {
      process.stdout.write(checkReport(comparison))
      return comparison.matches ? 0 : 1
    }
    process.stdout.write(repairSql(comparison, { backup: options.backup }))
    return 0
  } catch (error) {
    process.stderr.write(`migration-history: ${error.message}\n`)
    return error instanceof InputError ? 2 : 1
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))
