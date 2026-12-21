export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function browserDraftStorage(): DraftStorage | null {
  try {
    return globalThis.localStorage
  } catch {
    return null
  }
}

export function readDeviceDraft(key: string, storage: DraftStorage | null = browserDraftStorage()): string {
  try {
    return storage?.getItem(key) ?? ''
  } catch {
    return ''
  }
}

export function writeDeviceDraft(key: string, text: string, storage: DraftStorage | null = browserDraftStorage()): void {
  try {
    if (text === '') storage?.removeItem(key)
    else storage?.setItem(key, text)
  } catch {
  }
}
