export type CachedRemoteRead<T> = { status: 'ready'; value: T }

let remoteCache = new WeakMap<object, WeakMap<object, CachedRemoteRead<unknown>>>()

export function cachedRemoteRead<T>(source: object | null, read: object): CachedRemoteRead<T> | undefined {
  if (source === null) return undefined
  return remoteCache.get(source)?.get(read) as CachedRemoteRead<T> | undefined
}

export function rememberRemoteRead<T>(source: object, read: object, value: T): CachedRemoteRead<T> {
  const entry: CachedRemoteRead<T> = { status: 'ready', value }
  const reads = remoteCache.get(source) ?? new WeakMap<object, CachedRemoteRead<unknown>>()
  reads.set(read, entry)
  remoteCache.set(source, reads)
  return entry
}

export function clearRemoteReadCache(): void {
  remoteCache = new WeakMap()
}

export function warmRemoteRead<S extends object, T>(source: S, read: (source: S) => Promise<T>): Promise<void> {
  if (cachedRemoteRead(source, read) !== undefined) return Promise.resolve()
  return read(source).then(
    (value) => {
      if (cachedRemoteRead(source, read) === undefined) rememberRemoteRead(source, read, value)
    },
    () => undefined,
  )
}
