import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { compareHistory, parseFileNames, parseServerHistory, repairSql } from './migration-history.mjs'

const SCRIPT = fileURLToPath(new URL('./migration-history.mjs', import.meta.url))
const row = (version, name) => ({ version, name })
const file = (version, name) => `${version}_${name}.sql`

test('reads the list_migrations shape and a bare array', () => {
  const rows = [row('20261120100000', 'create_private_schema')]
  assert.deepEqual(parseServerHistory(JSON.stringify({ migrations: rows })), rows)
  assert.deepEqual(parseServerHistory(JSON.stringify(rows)), rows)
})

test('rejects input that is not JSON, has no migrations list, or rows without version and name', () => {
  assert.throws(() => parseServerHistory('{not json'), /not valid JSON/)
  assert.throws(() => parseServerHistory(JSON.stringify({ rows: [] })), /migrations/)
  assert.throws(() => parseServerHistory(JSON.stringify([{ version: '20261120100000' }])), /row 1.*name/)
  assert.throws(() => parseServerHistory(JSON.stringify([{ name: 'create_private_schema' }])), /row 1.*version/)
})

test('rejects a version or name that could carry SQL', () => {
  assert.throws(() => parseServerHistory(JSON.stringify([row("1'; drop table x; --", 'a')])), /row 1.*version/)
  assert.throws(() => parseServerHistory(JSON.stringify([row(20261120100000, 'a')])), /row 1.*version/)
  assert.throws(() => parseServerHistory(JSON.stringify([row('20261120100000', "a' or '1'='1")])), /row 1.*name/)
  assert.throws(() => parseServerHistory(JSON.stringify([row('20261120100000', 'Create-Schema')])), /row 1.*name/)
})

test('rejects two server rows with one version', () => {
  assert.throws(() => parseServerHistory(JSON.stringify([row('1', 'a'), row('1', 'b')])), /version 1.*twice/)
})

test('reads version and name from migration file names and refuses a name it cannot quote safely', () => {
  assert.deepEqual(parseFileNames([file('20261120100000', 'create_private_schema'), 'README.md']), [row('20261120100000', 'create_private_schema')])
  assert.throws(() => parseFileNames(["20261120100000_bad'name.sql"]), /bad'name/)
  assert.throws(() => parseFileNames([file('20261120100000', 'a'), file('20261120100000', 'b')]), /version 20261120100000.*twice/)
})

test('everything matches when every name has the same version on both sides', () => {
  const result = compareHistory([row('2', 'b'), row('1', 'a')], [row('1', 'a'), row('2', 'b')])
  assert.equal(result.matches, true)
  assert.deepEqual(result.problems, [])
  assert.equal(result.serverCount, 2)
  assert.equal(result.fileCount, 2)
})

test('a name applied through MCP keeps the apply time as version: a version mismatch', () => {
  const result = compareHistory([row('20261211023701', 'add_decks_illustration_key')], [row('20261210100000', 'add_decks_illustration_key')])
  assert.equal(result.matches, false)
  assert.deepEqual(result.problems, [{ name: 'add_decks_illustration_key', server: '20261211023701', file: '20261210100000', kind: 'version' }])
})

test('a name on the server only and a name in the files only are both reported', () => {
  const result = compareHistory([row('1', 'a'), row('9', 'server_only')], [row('1', 'a'), row('5', 'file_only')])
  assert.deepEqual(result.problems, [
    { name: 'file_only', server: null, file: '5', kind: 'file-only' },
    { name: 'server_only', server: '9', file: null, kind: 'server-only' },
  ])
})

test('a name used by two files pairs with the server rows in version order', () => {
  const name = 'alter_fc_stories_save_chapter_content_translations'
  const files = [row('20261212101000', name), row('20261206120100', name)]
  const server = [row('20261212150000', name), row('20261206120100', name)]
  const result = compareHistory(server, files)
  assert.deepEqual(result.problems, [{ name, server: '20261212150000', file: '20261212101000', kind: 'version' }])
})

test('rows and files of one name pair in version order whatever order each side is given in', () => {
  const name = 'alter_fc_stories_save_chapter_content_translations'
  const server = [row('20261206130000', name), row('20261212150000', name)]
  const files = [row('20261212101000', name), row('20261206120100', name)]
  assert.deepEqual(compareHistory(server, files).problems, [
    { name, server: '20261206130000', file: '20261206120100', kind: 'version' },
    { name, server: '20261212150000', file: '20261212101000', kind: 'version' },
  ])
})

test('version order is numeric: a shorter version comes first', () => {
  assert.deepEqual(compareHistory([row('9', 'a'), row('10', 'a')], [row('20', 'a'), row('30', 'a')]).problems, [
    { name: 'a', server: '9', file: '20', kind: 'version' },
    { name: 'a', server: '10', file: '30', kind: 'version' },
  ])
})

test('a name applied once on the server but filed twice leaves the later file unapplied', () => {
  const name = 'alter_fc_stories_get_chapter_editor_translations'
  const result = compareHistory([row('20261206120200', name)], [row('20261206120200', name), row('20261212101100', name)])
  assert.deepEqual(result.problems, [{ name, server: null, file: '20261212101100', kind: 'file-only' }])
})

const expectRows = (pairs, count, what) => [
  'do $$',
  'begin',
  `  if (select count(*) from supabase_migrations.schema_migrations where (version, name) in (values ${pairs})) <> ${count} then`,
  `    raise exception 'migration-history: ${what}';`,
  '  end if;',
  'end $$;',
]

test('the repair is one transaction: a check that every source row is there, the updates, a check that every row reached its file', () => {
  const result = compareHistory([row('1', 'a'), row('30', 'b')], [row('1', 'a'), row('3', 'b')])
  assert.equal(
    repairSql(result),
    [
      '-- 1 update(s) by scripts/migration-history.mjs: set each version to its migration file',
      'begin;',
      ...expectRows("('30', 'b')", 1, 'expected 1 row(s) at their server version; the history changed since list_migrations, generate the repair again'),
      "update supabase_migrations.schema_migrations set version = '3' where version = '30' and name = 'b';",
      ...expectRows("('3', 'b')", 1, 'expected 1 row(s) at their file version after the updates'),
      'commit;',
      '',
    ].join('\n'),
  )
})

test('--backup copies the history into the named table inside the transaction, after the source check', () => {
  const lines = repairSql(compareHistory([row('30', 'b')], [row('3', 'b')]), { backup: 'schema_migrations_backup_20261212' }).split('\n')
  const backup = 'create table supabase_migrations.schema_migrations_backup_20261212 as table supabase_migrations.schema_migrations;'
  assert.equal(lines.indexOf(backup), lines.indexOf('end $$;') + 1)
  assert.ok(lines.indexOf(backup) < lines.findIndex((line) => line.startsWith('update')))
})

test('--backup takes a [a-z0-9_]+ name other than schema_migrations, and only with --sql', () => {
  const { json, migrations } = fixture([row('30', 'b')], [file('3', 'b')])
  const ok = run('--sql', json, '--dir', migrations, '--backup', 'schema_migrations_backup_20261212')
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /create table supabase_migrations\.schema_migrations_backup_20261212 as table/)
  for (const name of ["x'; drop table y; --", 'Backup', 'schema_migrations']) {
    const bad = run('--sql', json, '--dir', migrations, '--backup', name)
    assert.equal(bad.status, 2, name)
    assert.match(bad.stderr, /--backup/, name)
  }
  const withCheck = run('--check', json, '--dir', migrations, '--backup', 'b1')
  assert.equal(withCheck.status, 2)
  assert.match(withCheck.stderr, /--backup only goes with --sql/)
})

test('nothing to repair prints no transaction', () => {
  assert.equal(repairSql(compareHistory([row('1', 'a')], [row('1', 'a')])), '-- nothing to repair: every version matches its migration file\n')
})

test('a target version held by another row that moves too is updated after that row moves', () => {
  const result = compareHistory([row('5', 'a'), row('3', 'b')], [row('3', 'a'), row('7', 'b')])
  const updates = repairSql(result).split('\n').filter((line) => line.startsWith('update'))
  assert.deepEqual(updates, [
    "update supabase_migrations.schema_migrations set version = '7' where version = '3' and name = 'b';",
    "update supabase_migrations.schema_migrations set version = '3' where version = '5' and name = 'a';",
  ])
})

test('two rows that swap versions are refused: no order frees the key', () => {
  const result = compareHistory([row('5', 'a'), row('3', 'b')], [row('3', 'a'), row('5', 'b')])
  assert.throws(() => repairSql(result), /target version 3 of a is held by b.*cycle/s)
})

test('a target version held by a row that does not move is refused', () => {
  const result = { matches: false, rows: [{ name: 'a', server: '5', file: '3', kind: 'version' }, { name: 'c', server: '3', file: '3', kind: 'ok' }], problems: [{ name: 'a', server: '5', file: '3', kind: 'version' }] }
  assert.throws(() => repairSql(result), /target version 3 of a is held by c, which keeps it/)
})

test('a name on one side only is refused: updating versions cannot repair it', () => {
  const result = compareHistory([row('1', 'a'), row('9', 'server_only')], [row('1', 'a')])
  assert.throws(() => repairSql(result), /server_only.*server only/)
})

const fixture = (serverRows, fileNames) => {
  const dir = mkdtempSync(join(tmpdir(), 'migration-history-'))
  const migrations = join(dir, 'migrations')
  mkdirSync(migrations)
  for (const name of fileNames) writeFileSync(join(migrations, name), '')
  const json = join(dir, 'server.json')
  writeFileSync(json, typeof serverRows === 'string' ? serverRows : JSON.stringify({ migrations: serverRows }))
  return { json, migrations }
}
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })

test('--check exits 0 when every row matches and counts are equal', () => {
  const { json, migrations } = fixture([row('1', 'a'), row('2', 'b')], [file('1', 'a'), file('2', 'b')])
  const result = run('--check', json, '--dir', migrations)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /2 server rows, 2 files: every version matches/)
})

test('--check exits 1 and prints name, server version and file version of each mismatch', () => {
  const { json, migrations } = fixture([row('1', 'a'), row('20', 'b')], [file('1', 'a'), file('2', 'b')])
  const result = run('--check', json, '--dir', migrations)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /\| name \| server version \| file version \|/)
  assert.match(result.stdout, /\| b \| 20 \| 2 \|/)
  assert.match(result.stdout, /1 version mismatch\(es\), 0 server only, 0 file only/)
})

test('--sql prints the repair transaction', () => {
  const { json, migrations } = fixture([row('1', 'a'), row('20', 'b')], [file('1', 'a'), file('2', 'b')])
  const result = run('--sql', json, '--dir', migrations)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /^begin;$/m)
  assert.match(result.stdout, /set version = '2' where version = '20' and name = 'b';/)
})

test('--sql exits 1 with the reason when the repair is refused', () => {
  const { json, migrations } = fixture([row('5', 'a'), row('3', 'b')], [file('3', 'a'), file('5', 'b')])
  const result = run('--sql', json, '--dir', migrations)
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /cycle/)
})

test('broken input exits 2 with a clear message, and so does a missing mode', () => {
  const { json, migrations } = fixture('{oops', [file('1', 'a')])
  const broken = run('--check', json, '--dir', migrations)
  assert.equal(broken.status, 2)
  assert.match(broken.stderr, /not valid JSON/)
  const missing = run('--check', join(migrations, 'nope.json'), '--dir', migrations)
  assert.equal(missing.status, 2)
  assert.match(missing.stderr, /cannot read/)
  const usage = run()
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /usage/)
})

test('a repeated or conflicting flag exits 2 instead of letting the later one win', () => {
  const { json, migrations } = fixture([row('1', 'a')], [file('1', 'a')])
  for (const args of [
    ['--check', json, '--sql', json, '--dir', migrations],
    ['--check', json, '--check', json, '--dir', migrations],
    ['--sql', json, '--sql', json, '--dir', migrations],
    ['--check', json, '--dir', migrations, '--dir', migrations],
  ]) {
    const result = run(...args)
    assert.equal(result.status, 2, args.join(' '))
    assert.equal(result.stdout, '', args.join(' '))
    assert.match(result.stderr, /given twice|only one of --check and --sql/, args.join(' '))
    assert.match(result.stderr, /usage:/, args.join(' '))
  }
})

test('an argument it does not know exits 2 with the usage; --help prints the usage and exits 0', () => {
  const { json, migrations } = fixture([row('1', 'a')], [file('1', 'a')])
  const extra = run('--check', json, 'extra', '--dir', migrations)
  assert.equal(extra.status, 2)
  assert.match(extra.stderr, /unknown argument extra/)
  assert.match(extra.stderr, /usage:/)
  const help = run('--help')
  assert.equal(help.status, 0)
  assert.match(help.stdout, /usage:/)
})

test('within a name, a row whose version equals a file is paired with that file first', () => {
  assert.deepEqual(compareHistory([row('5', 'x'), row('10', 'x'), row('20', 'x')], [row('10', 'x'), row('20', 'x')]).problems, [
    { name: 'x', server: '5', file: null, kind: 'server-only' },
  ])
})

test('the repair never moves a row that already matches a file of its name', () => {
  const result = compareHistory([row('20', 'x'), row('25', 'x')], [row('10', 'x'), row('20', 'x')])
  assert.deepEqual(result.problems, [{ name: 'x', server: '25', file: '10', kind: 'version' }])
  assert.deepEqual(repairSql(result).split('\n').filter((line) => line.startsWith('update')), [
    "update supabase_migrations.schema_migrations set version = '10' where version = '25' and name = 'x';",
  ])
})

test('a migration folder without any migration file exits 2 instead of reporting an empty match', () => {
  const { json, migrations } = fixture([], [])
  const result = run('--check', json, '--dir', migrations)
  assert.equal(result.status, 2)
  assert.match(result.stderr, /no migration file/)
})
