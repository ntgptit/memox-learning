import { Navigate } from '@tanstack/react-router'

import { visibleNavPages } from '@/features/admin'
import { useMyPermissions } from '@/features/auth'

export function ContentIndexRedirect() {
  const mine = useMyPermissions()
  const first = visibleNavPages(mine.status === 'ready' ? mine.permissions : []).find((page) => page.group === 'library')
  return first === undefined ? null : <Navigate to={`/admin${first.path}`} replace />
}
