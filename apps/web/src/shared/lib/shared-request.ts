type Entry<T> = { promise: Promise<T>; settledAt: number | null }

export type SharedRequest<T> = (owner: object, key: string, start: () => Promise<T>) => Promise<T>

export function createSharedRequest<T>(keepMs: number, now: () => number = () => Date.now()): SharedRequest<T> {
  const owners = new WeakMap<object, Map<string, Entry<T>>>()
  return (owner, key, start) => {
    let entries = owners.get(owner)
    if (entries === undefined) {
      entries = new Map()
      owners.set(owner, entries)
    }
    const known = entries.get(key)
    if (known !== undefined && (known.settledAt === null || now() - known.settledAt < keepMs)) return known.promise
    const entry: Entry<T> = { promise: start(), settledAt: null }
    entries.set(key, entry)
    const kept = entries
    entry.promise.then(
      () => {
        entry.settledAt = now()
      },
      () => {
        if (kept.get(key) === entry) kept.delete(key)
      },
    )
    return entry.promise
  }
}
