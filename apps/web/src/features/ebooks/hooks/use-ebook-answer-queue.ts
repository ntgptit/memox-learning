import { useCallback, useEffect, useRef } from 'react'

export interface PendingTextWriteRef {
  blockId: string
  itemId: string
  exerciseVersion: number
  revisionId: string
}

interface PendingTextWrite extends PendingTextWriteRef {
  timer: ReturnType<typeof setTimeout>
  flush: (revisionId: string) => void
}

export interface EbookAnswerWriteQueue {
  enqueueBlockWrite: <T>(blockId: string, task: () => Promise<T>) => Promise<T>
  scheduleTextWrite: (ref: PendingTextWriteRef, delayMs: number, flush: (revisionId: string) => void) => void
  clearItemTextWrite: (blockId: string, itemId: string, exerciseVersion: number) => void
  flushBlockTextWrites: (blockId: string) => void
  cancelBlockTextWrites: (blockId: string, exerciseVersion: number) => void
}

function runPending(pending: PendingTextWrite): void {
  pending.flush(pending.revisionId)
}

export function useEbookAnswerQueue(scopeKey: string): EbookAnswerWriteQueue {
  const blockQueuesRef = useRef<Map<string, Promise<void>>>(new Map())
  const pendingTextWritesRef = useRef<Map<string, PendingTextWrite>>(new Map())

  const enqueueBlockWrite = useCallback(
    <T,>(blockId: string, task: () => Promise<T>): Promise<T> => {
      const queueKey = `${scopeKey}:${blockId}`
      const previous = blockQueuesRef.current.get(queueKey) ?? Promise.resolve()
      const next = previous.catch(() => undefined).then(task)
      const tracked: Promise<void> = next.then(
        () => undefined,
        () => undefined,
      )
      blockQueuesRef.current.set(queueKey, tracked)
      void tracked.finally(() => {
        if (blockQueuesRef.current.get(queueKey) === tracked) {
          blockQueuesRef.current.delete(queueKey)
        }
      })
      return next
    },
    [scopeKey],
  )

  const pendingKeyOf = useCallback(
    (blockId: string, itemId: string, exerciseVersion: number) => `${scopeKey}:${blockId}:${itemId}:${String(exerciseVersion)}`,
    [scopeKey],
  )

  const clearItemTextWrite = useCallback(
    (blockId: string, itemId: string, exerciseVersion: number) => {
      const pendingKey = pendingKeyOf(blockId, itemId, exerciseVersion)
      const existing = pendingTextWritesRef.current.get(pendingKey)
      if (existing !== undefined) {
        clearTimeout(existing.timer)
        pendingTextWritesRef.current.delete(pendingKey)
      }
    },
    [pendingKeyOf],
  )

  const scheduleTextWrite = useCallback(
    (ref: PendingTextWriteRef, delayMs: number, flush: (revisionId: string) => void) => {
      const pendingKey = pendingKeyOf(ref.blockId, ref.itemId, ref.exerciseVersion)
      clearItemTextWrite(ref.blockId, ref.itemId, ref.exerciseVersion)
      const pending: PendingTextWrite = {
        ...ref,
        flush,
        timer: setTimeout(() => {
          pendingTextWritesRef.current.delete(pendingKey)
          runPending(pending)
        }, delayMs),
      }
      pendingTextWritesRef.current.set(pendingKey, pending)
    },
    [clearItemTextWrite, pendingKeyOf],
  )

  const flushBlockTextWrites = useCallback((blockId: string) => {
    for (const [key, pending] of [...pendingTextWritesRef.current.entries()]) {
      if (pending.blockId !== blockId) continue
      clearTimeout(pending.timer)
      pendingTextWritesRef.current.delete(key)
      runPending(pending)
    }
  }, [])

  const cancelBlockTextWrites = useCallback((blockId: string, exerciseVersion: number) => {
    for (const [key, pending] of [...pendingTextWritesRef.current.entries()]) {
      if (pending.blockId !== blockId) continue
      clearTimeout(pending.timer)
      pendingTextWritesRef.current.delete(key)
      if (pending.exerciseVersion !== exerciseVersion) runPending(pending)
    }
  }, [])

  useEffect(() => {
    const pendingMap = pendingTextWritesRef.current
    return () => {
      for (const [key, pending] of [...pendingMap.entries()]) {
        clearTimeout(pending.timer)
        pendingMap.delete(key)
        runPending(pending)
      }
    }
  }, [scopeKey])

  return {
    enqueueBlockWrite,
    scheduleTextWrite,
    clearItemTextWrite,
    flushBlockTextWrites,
    cancelBlockTextWrites,
  }
}
