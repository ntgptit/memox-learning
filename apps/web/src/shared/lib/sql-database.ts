export interface SqlExecutor {
  execute(sql: string, parameters?: unknown[]): Promise<unknown>
  getAll<T>(sql: string, parameters?: unknown[]): Promise<T[]>
  getOptional<T>(sql: string, parameters?: unknown[]): Promise<T | null>
}

export interface SqlDatabase extends SqlExecutor {
  writeTransaction<T>(callback: (transaction: SqlExecutor) => Promise<T>): Promise<T>
}
