import { useCallback } from 'react'

import { useAuth } from '@/features/auth'

import { defaultSiteOf, type DefaultSite } from '../domain/default-site'

export function useDefaultSite(): { site: DefaultSite; save: (site: DefaultSite) => Promise<void> } {
  const { state, service } = useAuth()
  const site = state.status === 'signedIn' ? defaultSiteOf(state.session.user) : 'ask'
  const save = useCallback(
    async (next: DefaultSite) => {
      if (service === null) throw new Error('Supabase is not configured')
      await service.setUserData({ default_site: next })
    },
    [service],
  )
  return { site, save }
}
