import { newId } from './ids'

const STORAGE_KEY = 'studybloom.device-id'
let memoryFallback: string | null = null

export function getDeviceId(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = safeLocalStorage()): string {
  try {
    const stored = storage?.getItem(STORAGE_KEY)
    if (stored) return stored
    const id = newId()
    storage?.setItem(STORAGE_KEY, id)
    if (storage !== undefined) return id
  } catch {
  }
  memoryFallback ??= newId()
  return memoryFallback
}

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}
