const MAX_LENGTH = 400

export async function describeWebLocks(): Promise<string> {
  const locks: LockManager | undefined = globalThis.navigator?.locks
  if (locks === undefined) return 'locks=unsupported'
  try {
    const { held = [], pending = [] } = await locks.query()
    const names = (list: readonly LockInfo[]) => list.map((lock) => lock.name ?? '?').join(',')
    return `locks held=[${names(held)}] pending=[${names(pending)}]`.slice(0, MAX_LENGTH)
  } catch {
    return 'locks=query-failed'
  }
}
