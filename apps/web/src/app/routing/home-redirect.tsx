import { useNavigate } from '@tanstack/react-router'

import { SITE_HOME, SiteChoiceDialog, useAdminAccess, useDefaultSite, type ChosenSite } from '@/features/admin'
import { useAuth } from '@/features/auth'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { AppLoading } from '@/shared/ui'

import { RedirectOnce } from './redirect-once'

function SiteChoice() {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const { save } = useDefaultSite()
  const choose = (site: ChosenSite, remember: boolean) => {
    if (remember) save(site).catch(() => toast.add({ title: t('admin.site.saveFailed'), type: 'error' }))
    void navigate({ to: SITE_HOME[site], replace: true })
  }
  return (
    <main id="main-content" className="min-h-dvh bg-muted">
      <SiteChoiceDialog onChoose={choose} />
    </main>
  )
}

export function HomeRedirect() {
  const { state } = useAuth()
  const { site } = useDefaultSite()
  const access = useAdminAccess()

  if (state.status === 'loading' || (state.status === 'signedIn' && access === 'loading')) {
    return <AppLoading />
  }
  if (state.status === 'signedOut') return <RedirectOnce to="/login" search={{ next: '/' }} />
  if (state.status !== 'signedIn' || access !== 'granted' || site === 'client') return <RedirectOnce to={SITE_HOME.client} />
  if (site === 'admin') return <RedirectOnce to={SITE_HOME.admin} />
  return <SiteChoice />
}
