import type { ReactNode } from 'react'

import { MAIN_CONTENT_ID, SkipLink } from './skip-link'

export function AppFrame({ topBar, phoneBar, tabBar, children }: { topBar?: ReactNode; phoneBar?: ReactNode; tabBar?: ReactNode; children: ReactNode }) {
  return (
    <div data-slot="app-frame" className="flex min-h-dvh flex-col bg-background">
      {topBar === undefined ? null : <SkipLink />}
      {topBar}
      {phoneBar}
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex min-w-0 flex-1 flex-col outline-none">
        {children}
      </main>
      {tabBar}
    </div>
  )
}

export function NotificationDot() {
  return <span data-slot="notification-dot" aria-hidden="true" className="absolute top-2 right-2.25 size-2.25 rounded-full bg-primary ring-2 ring-background" />
}
