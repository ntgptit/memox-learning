import type { ReactNode } from 'react'

import { SectionSurface } from '@/shared/ui'

export const SESSION_STICKY_BAR = 'border-border/80 bg-background/92 backdrop-blur-md'

export function SessionBentoCard({ children, className }: { children: ReactNode; className?: string }) {
  return <SectionSurface className={className}>{children}</SectionSurface>
}
