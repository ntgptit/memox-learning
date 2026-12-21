import { useCallback, useContext, useEffect, useRef, useState } from 'react'

import { AuthContext } from '@/features/auth'
import { useMyClasses, type MyClass } from '@/features/classes'

const STORAGE_PREFIX = 'sb.palette.classes.v1:'
const memoryCache = new Map<string, readonly MyClass[]>()
const EMPTY: readonly MyClass[] = []

export function readCachedPaletteClasses(userId: string): readonly MyClass[] {
  if (userId === '') return EMPTY
  const inMemory = memoryCache.get(userId)
  if (inMemory !== undefined) return inMemory
  if (typeof window === 'undefined') return EMPTY
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`)
    if (raw === null) return EMPTY
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return EMPTY
    const items = parsed.filter(
      (entry): entry is MyClass =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as MyClass).id === 'string' &&
        typeof (entry as MyClass).name === 'string',
    )
    memoryCache.set(userId, items)
    return items
  } catch {
    return EMPTY
  }
}

function writeCachedPaletteClasses(userId: string, classes: readonly MyClass[]): void {
  memoryCache.set(userId, classes)
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(classes))
  } catch {
    return
  }
}

export function clearPaletteClassesCache(): void {
  memoryCache.clear()
}

export function usePaletteUserId(): string {
  const auth = useContext(AuthContext)
  return auth?.state.status === 'signedIn' ? auth.state.session.user.id : ''
}

export function PaletteClassesSync({ userId, onSync }: { userId: string; onSync: (items: readonly MyClass[]) => void }) {
  const { state } = useMyClasses()
  const onSyncRef = useRef(onSync)
  const lastRef = useRef<{ userId: string; value: readonly MyClass[] } | null>(null)
  const readyValue = state.status === 'ready' ? state.value : null

  useEffect(() => {
    onSyncRef.current = onSync
  })

  useEffect(() => {
    if (readyValue === null) return
    if (lastRef.current !== null && lastRef.current.userId === userId && lastRef.current.value === readyValue) return
    lastRef.current = { userId, value: readyValue }
    writeCachedPaletteClasses(userId, readyValue)
    onSyncRef.current(readyValue)
  }, [readyValue, userId])

  return null
}

export function usePaletteClassesState(userId: string): { classes: readonly MyClass[]; sync: (items: readonly MyClass[]) => void } {
  const [synced, setSynced] = useState<{ userId: string; items: readonly MyClass[] } | null>(null)
  const sync = useCallback(
    (items: readonly MyClass[]) => {
      setSynced((previous) => (previous !== null && previous.userId === userId && previous.items === items ? previous : { userId, items }))
    },
    [userId],
  )
  const classes = synced !== null && synced.userId === userId ? synced.items : readCachedPaletteClasses(userId)
  return { classes, sync }
}
