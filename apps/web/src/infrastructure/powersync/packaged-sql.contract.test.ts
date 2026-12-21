import { globSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../tests/sqlite-test-database'

import { defineStatement } from './sql-statement'

const source = join(import.meta.dirname, '../..')
const ownTables = [
  'infrastructure/powersync/sql/count-downloaded-rows-by-table.sql',
  'infrastructure/powersync/sql/count-pending-uploads.sql',
  'infrastructure/powersync/sql/count-pending-uploads-by-table.sql',
]
const files = [...globSync('features/**/data/sql/*.sql', { cwd: source }), ...globSync('infrastructure/**/sql/*.sql', { cwd: source }).filter((file) => !ownTables.includes(file.replaceAll('\\', '/')))].sort()
const database = new SqliteTestDatabase(localSchemaSql())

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
})
