export interface ExclusiveLock {
  lost: Promise<void>
  release: () => void
}

export interface AcquireOptions {
  steal?: boolean
  locks?: LockManager | undefined
}

const NEVER: Promise<void> = new Promise<void>(() => undefined)

const UNSUPPORTED: ExclusiveLock = { lost: NEVER, release: () => undefined }

export async function acquireExclusiveLock(name: string, options: AcquireOptions = {}): Promise<ExclusiveLock | null> {
  const locks = 'locks' in options ? options.locks : (globalThis.navigator as Navigator | undefined)?.locks
  if (locks === undefined) return UNSUPPORTED
  try {
    return await new Promise<ExclusiveLock | null>((resolve) => {
      let release: () => void = () => undefined
      let markLost: () => void = () => undefined
      const lost = new Promise<void>((resolveLost) => {
        markLost = resolveLost
      })
      let granted = false
      const request = locks.request(name, options.steal === true ? { mode: 'exclusive', steal: true } : { mode: 'exclusive', ifAvailable: true }, (lock) => {
        if (lock === null) {
          resolve(null)
          return undefined
        }
        granted = true
        return new Promise<void>((held) => {
          release = held
          resolve({ lost, release: () => release() })
        })
      })
      request.then(undefined, () => {
        if (granted) markLost()
        else resolve(UNSUPPORTED)
      })
    })
  } catch {
    return UNSUPPORTED
  }
}
