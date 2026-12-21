import { Outlet, useLocation } from '@tanstack/react-router'

import { pageOfPath, SITE_HOME, useAdminAccess, visibleNavPages } from '@/features/admin'
import { useAuth, useMyPermissions } from '@/features/auth'
import { AppLoading } from '@/shared/ui'

import { RedirectOnce } from '../routing/redirect-once'

import { AdminFrame } from './admin-frame'

export function AdminLayout() {
  const { state } = useAuth()
  const access = useAdminAccess({ requireFresh: true })
  const mine = useMyPermissions()
  const { pathname, href } = useLocation()

  if (state.status === 'loading' || (state.status === 'signedIn' && access === 'loading')) return <AppLoading />
  if (state.status !== 'signedIn') return <RedirectOnce to="/login" search={{ next: href }} />
  if (access !== 'granted') return <RedirectOnce to={SITE_HOME.client} />

  const pages = visibleNavPages(mine.status === 'ready' ? mine.permissions : [])
  const current = pageOfPath(pathname, SITE_HOME.admin)
  const first = pages[0]
  if (current !== null && first !== undefined && !pages.includes(current)) return <RedirectOnce to={`${SITE_HOME.admin}${first.path}`} />
  return (
    <AdminFrame pages={pages}>
      <Outlet />
    </AdminFrame>
  )
}
