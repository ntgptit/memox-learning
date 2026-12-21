import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

export type ReaderSurface = 'default' | 'sepia'

export const READER_SURFACE_STORAGE_KEY = 'memox:reader-surface:v1'
export const READER_SEPIA_CLASS = 'scheme-sepia'

export interface ReaderSurfaceSync {
  stored: ReaderSurface | null | undefined
  save: (surface: ReaderSurface, onFailed: () => void) => void | PromiseLike<unknown>
}

export interface ReaderTheme {
  surface: ReaderSurface
  isSepia: boolean
  schemeClass: typeof READER_SEPIA_CLASS | undefined
  setSurface: (surface: ReaderSurface) => void
  toggleSepia: () => void
}

const listeners = new Set<() => void>()
let memory: ReaderSurface | null = null

function isReaderSurface(value: unknown): value is ReaderSurface {
  return value === 'default' || value === 'sepia'
}

function readStored(): ReaderSurface {
  if (memory !== null) return memory
  try {
    const stored = window.localStorage.getItem(READER_SURFACE_STORAGE_KEY)
    memory = isReaderSurface(stored) ? stored : 'default'
  } catch {
    memory = 'default'
  }
  return memory
}

function writeStored(surface: ReaderSurface): void {
  memory = surface
  for (const listener of listeners) listener()
  try {
    window.localStorage.setItem(READER_SURFACE_STORAGE_KEY, surface)
  } catch {
    return
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== READER_SURFACE_STORAGE_KEY) return
    memory = isReaderSurface(event.newValue) ? event.newValue : 'default'
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function'
}

export function resetReaderSurfaceMemory(): void {
  memory = null
}

export function useReaderTheme(sync?: ReaderSurfaceSync): ReaderTheme {
  const surface = useSyncExternalStore(subscribe, readStored, () => 'default' as const)
  const stored = sync?.stored
  const save = sync?.save
  const pending = useRef<ReaderSurface | null>(null)

  useEffect(() => {
    if (!isReaderSurface(stored)) return
    if (pending.current !== null) {
      if (pending.current === stored) pending.current = null
      return
    }
    if (stored !== readStored()) writeStored(stored)
  }, [stored])

  const setSurface = useCallback(
    (next: ReaderSurface) => {
      writeStored(next)
      if (save === undefined) return
      pending.current = next
      const settle = () => {
        if (pending.current === next) pending.current = null
      }
      try {
        const result = save(next, settle)
        if (isThenable(result)) result.then(undefined, settle)
      } catch (error) {
        settle()
        throw error
      }
    },
    [save],
  )
  const toggleSepia = useCallback(() => setSurface(readStored() === 'sepia' ? 'default' : 'sepia'), [setSurface])

  return { surface, isSepia: surface === 'sepia', schemeClass: surface === 'sepia' ? READER_SEPIA_CLASS : undefined, setSurface, toggleSepia }
}
