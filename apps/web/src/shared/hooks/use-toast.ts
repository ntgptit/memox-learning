import { useSyncExternalStore } from 'react'

export interface ToastInput {
  id?: string
  title: string
  description?: string
  type?: 'success' | 'error' | 'info'
  priority?: 'low' | 'high'
  timeout?: number
  actionProps?: { children: string; onClick: () => void }
  onClose?: () => void
}

export interface QueuedToast extends ToastInput {
  id: string
}

export interface AppToast {
  add: (input: ToastInput) => string
  close: (id: string) => void
}

export const DEFAULT_TOAST_MS = 5000

let counter = 0
let queue: readonly QueuedToast[] = []
const listeners = new Set<() => void>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()

function publish(next: readonly QueuedToast[]) {
  queue = next
  listeners.forEach((listener) => listener())
}

function closeToast(id: string) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  const toast = queue.find((item) => item.id === id)
  if (toast === undefined) return
  publish(queue.filter((item) => item.id !== id))
  toast.onClose?.()
}

function addToast(input: ToastInput): string {
  const id = input.id ?? `toast-${(counter += 1)}`
  clearTimeout(timers.get(id))
  timers.delete(id)
  publish([...queue.filter((item) => item.id !== id), { ...input, id }])
  const timeout = input.timeout ?? (input.type === 'error' ? 0 : DEFAULT_TOAST_MS)
  if (timeout > 0) timers.set(id, setTimeout(() => closeToast(id), timeout))
  return id
}

const TOAST: AppToast = { add: addToast, close: closeToast }

export function useToast(): AppToast {
  return TOAST
}

export function useToasts(): readonly QueuedToast[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => queue,
    () => queue,
  )
}

export function resetToasts() {
  timers.forEach((timer) => clearTimeout(timer))
  timers.clear()
  publish([])
}
