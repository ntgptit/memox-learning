import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

type AuthLinkTarget = { to: '/forgot-password' } | { to: '/login' | '/register'; next?: string | undefined }

export function AuthTextLink({ className, children, 'data-part': part, ...target }: AuthLinkTarget & { className?: string; children: ReactNode; 'data-part'?: string }) {
  const classes = cn('inline-flex min-h-11 items-center rounded-sm text-link type-label underline-offset-4 hover:underline', className)
  if (target.to === '/forgot-password') {
    return (
      <AppLink to="/forgot-password" data-part={part} className={classes}>
        {children}
      </AppLink>
    )
  }
  const search = 'next' in target && target.next !== undefined ? { next: target.next } : {}
  return (
    <AppLink to={target.to} search={search} data-part={part} className={classes}>
      {children}
    </AppLink>
  )
}
