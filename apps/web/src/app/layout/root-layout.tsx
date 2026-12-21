import { Outlet } from '@tanstack/react-router'

import { Toaster } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'

import { StaleBuildNotice } from '../pwa/stale-build-notice'
import { ToastBridge } from '../shell/toast-bridge'

export function RootLayout() {
  const t = useT()
  return (
    <Toaster closeLabel={t('common.close')} viewportLabel={t('common.notifications')}>
      <ToastBridge />
      <StaleBuildNotice />
      <Outlet />
    </Toaster>
  )
}
