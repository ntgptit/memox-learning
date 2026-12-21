import { useEffect, useRef, useState } from 'react'

import { clearRemoteReadCache } from './remote-read-cache'

export interface TableChangeSource {
  onChangeWithCallback(
    handler: { onChange: () => void | Promise<void>; onError?: (error: unknown) => void },
    options: { tables: string[]; throttleMs?: number; signal?: AbortSignal },
  ): () => void
}

export type LiveRead<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown }

const MAX_CACHED_READS = 40
let readCache = new WeakMap<object, Map<string, { status: 'ready'; data: unknown }>>()

export function clearReadCache(): void {
  readCache = new WeakMap()
  clearRemoteReadCache()
}

function remember(database: object, key: string, read: { status: 'ready'; data: unknown }): void {
  const entries = readCache.get(database) ?? new Map()
  entries.delete(key)
  entries.set(key, read)
  if (entries.size > MAX_CACHED_READS) entries.delete(entries.keys().next().value as string)
  readCache.set(database, entries)
}

export function warmLiveRead<Db extends object, T>(database: Db, cacheKey: string, load: (database: Db) => Promise<T>): Promise<void> {
  if (readCache.get(database)?.has(cacheKey) === true) return Promise.resolve()
  return load(database).then(
    (data) => {
      if (readCache.get(database)?.has(cacheKey) !== true) remember(database, cacheKey, { status: 'ready', data })
    },
    () => undefined,
  )
}

export function useLiveRead<Db extends TableChangeSource, T>(
  database: Db | null,
  load: (database: Db) => Promise<T>,
  tables: readonly string[],
  throttleMs = 50,
  reloadKey: unknown = null,
  cacheKey: string | null = null,
): LiveRead<T> {
  const [result, setResult] = useState<{ database: Db; key: string | null; read: LiveRead<T> } | null>(null)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })
  const tableKey = tables.join(',')

  useEffect(() => {
    if (database === null) return
    const controller = new AbortController()
    const reads = { latest: 0 }
    const refresh = () => {
      reads.latest += 1
      const run = reads.latest
      const isCurrent = () => !controller.signal.aborted && run === reads.latest
      loadRef.current(database).then(
        (data) => {
          if (!isCurrent()) return
          const read = { status: 'ready' as const, data }
          if (cacheKey !== null) remember(database, cacheKey, read)
          setResult({ database, key: cacheKey, read })
        },
        (error: unknown) => {
          if (isCurrent()) setResult({ database, key: cacheKey, read: { status: 'error', error } })
        },
      )
    }
    refresh()
    const stop = database.onChangeWithCallback({ onChange: refresh }, { tables: tableKey.split(','), throttleMs, signal: controller.signal })
    return () => {
      controller.abort()
      stop()
    }
  }, [database, tableKey, throttleMs, reloadKey, cacheKey])

  const current = result !== null && result.database === database ? result : null
  if (database !== null && cacheKey !== null && current?.key !== cacheKey) {
    const cached = readCache.get(database)?.get(cacheKey)
    if (cached !== undefined) return cached as LiveRead<T>
  }
  if (current === null) return { status: 'loading' }
  return current.read
}
