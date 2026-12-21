import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import type { CallbackSearch } from '../domain/auth-search'
import { useAuthCallback } from '../hooks/use-auth-callback'
import { AuthCallbackView } from '../ui/auth-callback-view'

export function AuthCallbackScreen({ search }: { search: CallbackSearch }) {
  const navigate = useNavigate()
  const state = useAuthCallback({ code: search.code, next: search.next })

  useEffect(() => {
    if (state.status === 'done') void navigate({ href: state.to, replace: true })
    if (state.status === 'failed') void navigate({ to: '/login', search: search.next === undefined ? { error: 'callback' } : { error: 'callback', next: search.next }, replace: true })
  }, [state, search.next, navigate])

  return <AuthCallbackView />
}
