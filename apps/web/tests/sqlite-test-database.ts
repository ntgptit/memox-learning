/// <reference types="node" />
import type { SQLInputValue } from 'node:sqlite'

import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

// Loaded at run time, not imported: the jsdom test environment cannot bundle a
// Node built-in, and component tests use this database too.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite')
const { AsyncLocalStorage } = process.getBuiltinModule('node:async_hooks') as typeof import('node:async_hooks')

/**
 * Set while a write transaction's callback runs. PowerSync's web database has one connection: a statement sent through the
 * database itself (not through the transaction) from inside that callback waits for the transaction to end, which never
 * happens. The adapter fails such a call instead of letting it pass, as plain SQLite would.
 */
const insideTransaction = new AsyncLocalStorage<SqliteTestDatabase>()

/**
 * In-memory SQLite implementing the repository SqlDatabase interface.
 * Build tables with localSchemaSql() (tests/local-schema.ts) so they match the client schema.
 * Works in the node and jsdom test environments.
 */
export class SqliteTestDatabase implements SqlDatabase {
  readonly raw = new DatabaseSync(':memory:')

  constructor(schemaSql: string) {
    this.raw.exec(schemaSql)
  }

  /** What the transaction callback gets: the same database, without the deadlock check. */
  private readonly transaction: SqlExecutor = {
    execute: async (sql, parameters = []) => this.raw.prepare(sql).run(...(parameters as SQLInputValue[])),
    getAll: async <T>(sql: string, parameters: unknown[] = []) => this.raw.prepare(sql).all(...(parameters as SQLInputValue[])) as T[],
    getOptional: async <T>(sql: string, parameters: unknown[] = []) => (this.raw.prepare(sql).get(...(parameters as SQLInputValue[])) as T | undefined) ?? null,
  }

  private outsideTransaction(sql: string): void {
    if (insideTransaction.getStore() === this) {
      throw new Error(`a statement went through the database inside its own write transaction (it would wait forever in PowerSync); use the transaction: ${sql.slice(0, 80)}`)
    }
  }

  async execute(sql: string, parameters: unknown[] = []): Promise<unknown> {
    this.outsideTransaction(sql)
    return this.transaction.execute(sql, parameters)
  }

  async getAll<T>(sql: string, parameters: unknown[] = []): Promise<T[]> {
    this.outsideTransaction(sql)
    return this.transaction.getAll<T>(sql, parameters)
  }

  async getOptional<T>(sql: string, parameters: unknown[] = []): Promise<T | null> {
    this.outsideTransaction(sql)
    return this.transaction.getOptional<T>(sql, parameters)
  }

  private writeLock: Promise<unknown> = Promise.resolve()

  /** Write transactions wait for each other, like PowerSync's write lock. */
  writeTransaction<T>(callback: (transaction: SqlExecutor) => Promise<T>): Promise<T> {
    const run = this.writeLock.then(() => this.runTransaction(callback))
    this.writeLock = run.catch(() => undefined)
    return run
  }

  private async runTransaction<T>(callback: (transaction: SqlExecutor) => Promise<T>): Promise<T> {
    this.raw.exec('BEGIN')
    try {
      const result = await insideTransaction.run(this, () => callback(this.transaction))
      this.raw.exec('COMMIT')
      return result
    } catch (error) {
      this.raw.exec('ROLLBACK')
      throw error
    }
  }
}
