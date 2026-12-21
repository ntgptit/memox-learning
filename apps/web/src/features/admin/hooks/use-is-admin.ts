import { useMyPermissions } from '@/features/auth'

import { visibleNavPages } from '../domain/admin-nav'

export type AdminAccess = 'loading' | 'granted' | 'denied'

export function useAdminAccess({ requireFresh = false }: { requireFresh?: boolean } = {}): AdminAccess {
  const mine = useMyPermissions()
  if (mine.status === 'loading') return 'loading'
  if (visibleNavPages(mine.permissions).length > 0) return 'granted'
  return requireFresh && !mine.fresh ? 'loading' : 'denied'
}
