import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

export function PhoneBar({ className, ...props }: ComponentProps<'header'>) {
  return <header data-slot="phone-bar" className={cn('sticky top-0 z-30 flex h-13 items-center gap-0.5 border-b border-border bg-background pr-1.5 pl-4 md:hidden', className)} {...props} />
}

export function PhoneBarTitle({ root = false, className, ...props }: ComponentProps<'p'> & { root?: boolean }) {
  return <p data-slot="phone-bar-title" className={cn('min-w-0 flex-1 truncate text-foreground', root ? 'type-title' : 'type-heading', className)} {...props} />
}
