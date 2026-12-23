import { globSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../tests/local-schema'
import { powersyncSchemaSql } from '../../../tests/powersync-schema'
import { SqliteTestDatabase } from '../../../tests/sqlite-test-database'

import { defineStatement } from './sql-statement'

const source = join(import.meta.dirname, '../..')
const ownTables = [
  'infrastructure/powersync/sql/count-downloaded-rows-by-table.sql',
  'infrastructure/powersync/sql/count-pending-uploads.sql',
  'infrastructure/powersync/sql/count-pending-uploads-by-table.sql',
]
const files = [...globSync('features/**/data/sql/*.sql', { cwd: source }), ...globSync('infrastructure/**/sql/*.sql', { cwd: source }).filter((file) => !ownTables.includes(file.replaceAll('\\', '/')))].sort()
const reads = files.filter((file) => /[\\/](select|count)-[^\\/]+$/.test(file))
const database = new SqliteTestDatabase(localSchemaSql())
const deviceDatabase = new SqliteTestDatabase(powersyncSchemaSql())

const SMALL_CATALOGUES = ['ps_data__languages']

function scannedLeftJoins(sql: string): string[] {
  const plan = deviceDatabase.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as { detail: string }[]
  return plan
    .map((step) => step.detail)
    .filter((detail) => /^SCAN .*LEFT-JOIN/.test(detail))
    .filter((detail) => !SMALL_CATALOGUES.some((table) => detail.startsWith(`SCAN ${table} `)))
}

describe('packaged SQL statements', () => {
  it('exist', () => {
    expect(files.length).toBeGreaterThan(60)
  })

  it.each(files)('%s is one checked statement that compiles', (file) => {
    const statement = defineStatement(readFileSync(join(source, file), 'utf8'))
    expect(() => database.raw.prepare(statement.sql), relative(source, file)).not.toThrow()
  })

  it.each(files)('%s is named <verb>-<object>.sql in kebab-case', (file) => {
    expect(file.split(/[\\/]/).at(-1)).toMatch(/^(select|insert|update|upsert|delete|count)-[a-z0-9]+(?:-[a-z0-9]+)*\.sql$/)
  })

  it('the plan check sees a left join that PowerSync answers by scanning the whole table', () => {
    const sql = 'SELECT p.id, t.body FROM story_paragraphs p LEFT JOIN story_paragraph_translations t ON t.paragraph_id = p.id'
    expect(scannedLeftJoins(sql)).toHaveLength(1)
  })

  it.each(reads)('%s never scans a whole table for each row of a left join', (file) => {
    expect(scannedLeftJoins(defineStatement(readFileSync(join(source, file), 'utf8')).sql)).toEqual([])
  })
})
