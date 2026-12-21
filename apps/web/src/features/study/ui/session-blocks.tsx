import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export const SESSION_PAGE_SHELL = 'flex min-h-vvh flex-col bg-surface-tint'
export const SESSION_STICKY_BAR = 'border-border/80 bg-background/92 backdrop-blur-md'
export const SESSION_BENTO_CARD = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6'
export const SESSION_SHOWCASE_CARD = 'rounded-4xl border border-border bg-surface-raised p-6 shadow-popover-elevated md:p-8'

export function SessionBentoCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(SESSION_BENTO_CARD, className)}>{children}</div>
}
