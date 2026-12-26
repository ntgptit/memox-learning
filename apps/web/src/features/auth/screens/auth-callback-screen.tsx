import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo } from 'react'

import { parseInviteTokens, type CallbackSearch } from '../domain/auth-search'
import { useAuthCallback } from '../hooks/use-auth-callback'
import { AuthCallbackView } from '../ui/auth-callback-view'

export function AuthCallbackScreen({ search }: { search: CallbackSearch }) {
  const navigate = useNavigate()
  const { hash } = useLocation()
  const invite = useMemo(() => parseInviteTokens(hash), [hash])
  const state = useAuthCallback({ code: search.code, next: search.next, tokenHash: search.token_hash, tokenType: search.type, invite })

  useEffect(() => {
    if (state.status === 'done') void navigate({ href: state.to, replace: true })
    if (state.status === 'failed') void navigate({ to: '/login', search: search.next === undefined ? { error: 'callback' } : { error: 'callback', next: search.next }, replace: true })
  }, [state, search.next, navigate])

  return <AuthCallbackView />
}
