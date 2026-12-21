import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

const SIDE = {
  top: 'top-0 border-b',
  bottom: 'bottom-0 border-t',
} as const

export function StickyBar({ side = 'top', className, ...props }: ComponentProps<'header'> & { side?: keyof typeof SIDE }) {
  return <header data-slot="sticky-bar" data-side={side} className={cn('sticky z-30 border-border bg-background', SIDE[side], className)} {...props} />
}
