import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { AppProviders } from '@/app/providers/app-providers'
import { PwaInstallPrompt } from '@/app/pwa/pwa-install-prompt'
import { PwaUpdatePrompt } from '@/app/pwa/pwa-update-prompt'
import { reloadOnChunkError } from '@/app/pwa/reload-on-chunk-error'
import { installNativeNavigation } from '@/app/routing/native-navigation'
import { notificationIntents } from '@/app/routing/notification-intent-buffer'
import { followWebPushClicks } from '@/app/routing/web-push-navigation'
import { router } from '@/app/router'

import { isNativeApp } from '@/infrastructure/capacitor/platform'
import { deviceLog } from '@/infrastructure/logging/device-log'
import { guardViewTransitions } from '@/shared/lib/view-transition'
import { installDeviceLogging } from '@/shared/logging/device-logging'

installDeviceLogging({ deviceSink: deviceLog.sink })
guardViewTransitions()
installNativeNavigation(router)
if (!isNativeApp) {
  reloadOnChunkError()
  followWebPushClicks(notificationIntents)
}

const rootElement = document.getElementById('root')
if (rootElement === null) {
  throw new Error('Missing #root element in index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      {isNativeApp ? null : (
        <>
          <PwaUpdatePrompt />
          <PwaInstallPrompt />
        </>
      )}
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
