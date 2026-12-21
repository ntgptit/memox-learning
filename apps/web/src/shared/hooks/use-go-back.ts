import { useCanGoBack, useNavigate, useRouter, type NavigateOptions } from '@tanstack/react-router'
import { useCallback } from 'react'

export type GoBackFallback = NavigateOptions

export function useGoBack(): (fallback: GoBackFallback) => void {
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  return useCallback(
    (fallback) => {
      if (canGoBack) router.history.back()
      else void navigate(fallback)
    },
    [canGoBack, router, navigate],
  )
}
