import type { PowerSyncDatabase } from '@powersync/web'

export interface E2EDatabaseHook {
  execute(sql: string, parameters?: unknown[]): Promise<void>
  executeAll(statements: readonly (readonly [string, unknown[]])[]): Promise<void>
  getAll(sql: string, parameters?: unknown[]): Promise<unknown[]>
}

declare global {
  interface Window {
    __studybloomE2E?: E2EDatabaseHook
  }
}

export function exposeDatabaseForE2E(database: PowerSyncDatabase | null): void {
  if (import.meta.env.VITE_E2E !== '1') return
  if (database === null) {
    delete window.__studybloomE2E
    return
  }
  window.__studybloomE2E = {
    execute: async (sql, parameters = []) => {
      await database.execute(sql, parameters)
    },
    executeAll: async (statements) => {
      await database.writeTransaction(async (transaction) => {
        for (const [sql, parameters] of statements) await transaction.execute(sql, [...parameters])
      })
    },
    getAll: (sql, parameters = []) => database.getAll(sql, parameters),
  }
}
