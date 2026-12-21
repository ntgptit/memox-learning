import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { compareRoutines, readDatabaseDump, readSchemaRoutines } from './check-schema-routines.mjs'

const SCRIPT = fileURLToPath(new URL('./check-schema-routines.mjs', import.meta.url))

function schemas(files) {
  const root = mkdtempSync(join(tmpdir(), 'schema-routines-'))
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), body)
  }
  return root
}

const file = (name, body, quote = '$$') => `CREATE OR REPLACE FUNCTION public.${name}() RETURNS void\n    LANGUAGE plpgsql\n    AS ${quote}\n${body}\n${quote};\n\ncomment on function public.${name}() is 'x';\n`
const dumpLine = (schema, name, src) => `${schema}\t${name}\t${Buffer.from(src, 'utf8').toString('base64')}`

test('reads the body of each routine file between its dollar quotes, $$ or a named tag', () => {
  const root = schemas({
    'public/functions/a/fc_a_one.sql': file('fc_a_one', 'begin\n  null;\nend;'),
    'private/functions/a/fc_a_two.sql': file('fc_a_two', "  select '$' || 'x'", '$_$'),
    'README.md': 'not a routine',
  })
  assert.deepEqual(readSchemaRoutines(root), [
    { key: 'private.fc_a_two', file: 'private/functions/a/fc_a_two.sql', body: "\n  select '$' || 'x'\n" },
    { key: 'public.fc_a_one', file: 'public/functions/a/fc_a_one.sql', body: '\nbegin\n  null;\nend;\n' },
  ])
})

test('a body equal up to whitespace matches; a different body, a routine missing from the database or a file-less routine does not', () => {
  const routines = [
    { key: 'public.fc_same', file: 'public/functions/x/fc_same.sql', body: '\nbegin\n  null;\nend;\n' },
    { key: 'public.fc_changed', file: 'public/functions/x/fc_changed.sql', body: '\n  select 1\n' },
    { key: 'public.fc_gone', file: 'public/functions/x/fc_gone.sql', body: 'select 1' },
  ]
  const database = [
    { key: 'public.fc_same', src: 'begin null;   end;' },
    { key: 'public.fc_changed', src: '\n  select 2\n' },
    { key: 'private.fc_orphan', src: 'select 1' },
  ]
  assert.deepEqual(compareRoutines(routines, database), [
    'public/functions/x/fc_changed.sql: the body differs from public.fc_changed in the database after every migration',
    'public/functions/x/fc_gone.sql: public.fc_gone is not in the database after every migration',
    'private.fc_orphan: in the database but has no file in supabase/schemas',
  ])
})

test('an overloaded routine matches when one overload has the body of the file', () => {
  const routines = [{ key: 'public.fc_over', file: 'public/functions/x/fc_over.sql', body: 'select 2' }]
  assert.deepEqual(compareRoutines(routines, [{ key: 'public.fc_over', src: 'select 1' }, { key: 'public.fc_over', src: 'select 2' }]), [])
})

test('reads the dump psql writes (schema, name, base64 body) and the CLI exits 1 on a difference', () => {
  const root = schemas({ 'public/functions/a/fc_a_one.sql': file('fc_a_one', '  select 1') })
  const dir = mkdtempSync(join(tmpdir(), 'schema-dump-'))
  const good = join(dir, 'good.tsv')
  const bad = join(dir, 'bad.tsv')
  writeFileSync(good, `${dumpLine('public', 'fc_a_one', '\n  select 1\n')}\n`)
  writeFileSync(bad, `${dumpLine('public', 'fc_a_one', 'select 2')}\n`)
  assert.deepEqual(readDatabaseDump(good), [{ key: 'public.fc_a_one', src: '\n  select 1\n' }])
  assert.equal(spawnSync(process.execPath, [SCRIPT, good, root], { encoding: 'utf8' }).status, 0)
  const run = spawnSync(process.execPath, [SCRIPT, bad, root], { encoding: 'utf8' })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /fc_a_one\.sql: the body differs/)
})
