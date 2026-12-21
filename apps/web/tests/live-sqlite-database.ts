import type { TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { SqliteTestDatabase } from './sqlite-test-database'

/**
 * SqliteTestDatabase that also reports changes, like PowerSync's onChange: after any
 * write every listener fires (tables are not tracked; a reload is always safe).
 */
export class LiveSqliteTestDatabase extends SqliteTestDatabase implements TableChangeSource {
  private readonly listeners = new Set<() => void>()

  onChangeWithCallback(handler: { onChange: () => void | Promise<void> }, options: { signal?: AbortSignal }): () => void {
    const listener = () => void handler.onChange()
    this.listeners.add(listener)
    const stop = () => this.listeners.delete(listener)
    options.signal?.addEventListener('abort', stop)
    return stop
  }

  override async execute(sql: string, parameters: unknown[] = []): Promise<unknown> {
    const result = await super.execute(sql, parameters)
    if (!/^\s*select/i.test(sql)) this.notify()
    return result
  }

  override async writeTransaction<T>(callback: (transaction: SqlExecutor) => Promise<T>): Promise<T> {
    const result = await super.writeTransaction(callback)
    this.notify()
    return result
  }

  private notify() {
    for (const listener of [...this.listeners]) listener()
  }
}
