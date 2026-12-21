import { Outlet, useLocation } from '@tanstack/react-router'

import { useAuth } from '@/features/auth'
import { AppLoading } from '@/shared/ui'

import { RedirectOnce } from '../routing/redirect-once'
import { FrameBackground } from '../shell/frame-background'
import { LearnerFrame } from '../shell/learner-frame'

export function AppLayout() {
  const { state } = useAuth()
  const { href } = useLocation()
  if (state.status === 'loading') return <AppLoading />
  if (state.status !== 'signedIn') return <RedirectOnce to="/login" search={{ next: href }} />
  return (
    <>
      <FrameBackground ownerId={state.session.user.id} />
      <LearnerFrame>
        <Outlet />
      </LearnerFrame>
    </>
  )
}
