import { useBlocker } from '@tanstack/react-router'

export interface LeaveGuard {
  blocked: boolean
  stay: () => void
  leave: () => void
}

export function useLeaveGuard(dirty: boolean | (() => boolean), { warnOnReload = true }: { warnOnReload?: boolean } = {}): LeaveGuard {
  const isDirty = () => (typeof dirty === 'function' ? dirty() : dirty)
  const blocker = useBlocker({ shouldBlockFn: isDirty, enableBeforeUnload: warnOnReload && isDirty, withResolver: true })
  return { blocked: blocker.status === 'blocked', stay: () => blocker.reset?.(), leave: () => blocker.proceed?.() }
}
