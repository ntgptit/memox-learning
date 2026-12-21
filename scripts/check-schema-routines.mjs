#!/usr/bin/env node
// Checks that every routine in the database after all migrations has the body of its file in supabase/schemas, up to whitespace
// (defect 2026-12-12-p5-migration-rebuilt-list-catalogue-from-stale-body: a migration that copies an old body silently undoes another
// branch's change). Run by scripts/test-db.sh with a dump of pg_proc: one line per routine of schemas public and private,
// "schema<TAB>name<TAB>base64(prosrc)". Exit 1 on a body that differs, a file whose routine is missing, or a routine without a file.
//   node scripts/check-schema-routines.mjs <dump.tsv> [supabase/schemas]
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = fileURLToPath(new URL('../supabase/schemas', import.meta.url))
const BODY = /\bAS\s+(\$[A-Za-z_]*\$)([\s\S]*?)\1/i

const normalise = (text) => text.replace(/\s+/g, ' ').trim()

function sqlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sqlFiles(path)
    return entry.name.endsWith('.sql') ? [path] : []
  })
}

export function readSchemaRoutines(root = DEFAULT_ROOT) {
  return sqlFiles(root)
    .map((path) => {
      const file = relative(root, path).split(sep).join('/')
      const schema = file.split('/')[0]
      const name = file.slice(file.lastIndexOf('/') + 1, -'.sql'.length)
      const body = BODY.exec(readFileSync(path, 'utf8'))?.[2] ?? ''
      return { key: `${schema}.${name}`, file, body }
    })
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

export function readDatabaseDump(path) {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [schema, name, encoded] = line.split('\t')
      return { key: `${schema}.${name}`, src: Buffer.from(encoded ?? '', 'base64').toString('utf8') }
    })
}

export function compareRoutines(routines, database) {
  const problems = []
  const bodies = new Map()
  for (const row of database) bodies.set(row.key, [...(bodies.get(row.key) ?? []), normalise(row.src)])
  for (const routine of routines) {
    const found = bodies.get(routine.key)
    if (found === undefined) problems.push(`${routine.file}: ${routine.key} is not in the database after every migration`)
    else if (!found.includes(normalise(routine.body))) problems.push(`${routine.file}: the body differs from ${routine.key} in the database after every migration`)
  }
  const files = new Set(routines.map((routine) => routine.key))
  for (const key of new Set(database.map((row) => row.key))) {
    if (!files.has(key)) problems.push(`${key}: in the database but has no file in supabase/schemas`)
  }
  return problems
}

function main([dump, root = DEFAULT_ROOT]) {
  if (dump === undefined) {
    console.error('usage: node scripts/check-schema-routines.mjs <dump.tsv> [supabase/schemas]')
    return 2
  }
  const routines = readSchemaRoutines(root)
  const problems = compareRoutines(routines, readDatabaseDump(dump))
  for (const problem of problems) console.error(`check-schema-routines: ${problem}`)
  if (problems.length > 0) return 1
  console.log(`${routines.length} routine(s) of supabase/schemas match the database after every migration`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))
