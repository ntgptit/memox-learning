import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import { DEFAULT_READER_THEME, isReaderTheme, type ReaderTheme } from '@/shared/lib/reader-theme'

export const READER_THEME_STORAGE_KEY = 'memox:reader-surface:v1'

export interface ReaderThemeSync {
  stored: ReaderTheme | undefined
  save: (theme: ReaderTheme, onFailed: () => void) => void | PromiseLike<unknown>
}

export interface ReaderThemeControls {
  theme: ReaderTheme
  setTheme: (theme: ReaderTheme) => void
}

const listeners = new Set<() => void>()
let memory: ReaderTheme | null = null

function readStored(): ReaderTheme {
  if (memory !== null) return memory
  try {
    const stored = window.localStorage.getItem(READER_THEME_STORAGE_KEY)
    memory = isReaderTheme(stored) ? stored : DEFAULT_READER_THEME
  } catch {
    memory = DEFAULT_READER_THEME
  }
  return memory
}

function writeStored(theme: ReaderTheme): void {
  memory = theme
  for (const listener of listeners) listener()
  try {
    window.localStorage.setItem(READER_THEME_STORAGE_KEY, theme)
  } catch {
    return
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== READER_THEME_STORAGE_KEY) return
    memory = isReaderTheme(event.newValue) ? event.newValue : DEFAULT_READER_THEME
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

export function resetReaderThemeMemory(): void {
  memory = null
}

export function useReaderTheme(sync?: ReaderThemeSync): ReaderThemeControls {
  const theme = useSyncExternalStore(subscribe, readStored, () => DEFAULT_READER_THEME)
  const stored = sync?.stored
  const save = sync?.save
  const pending = useRef<ReaderTheme | null>(null)

  useEffect(() => {
    if (stored === undefined) return
    if (pending.current !== null) {
      if (pending.current === stored) pending.current = null
      return
    }
    if (stored !== readStored()) writeStored(stored)
  }, [stored])

  const setTheme = useCallback(
    (next: ReaderTheme) => {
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

  return { theme, setTheme }
}
