import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

export function TopBar({ className, children, ...props }: ComponentProps<'header'>) {
  return (
    <header data-slot="top-bar" className={cn('sticky top-0 z-30 hidden border-b border-border/80 bg-background/92 backdrop-blur-md md:block', className)} {...props}>
      <div className="mx-auto flex h-16 w-full max-w-312 items-center gap-2 px-4 lg:gap-5 lg:px-6">{children}</div>
    </header>
  )
}

export function TopBarNav({ className, ...props }: ComponentProps<'nav'>) {
  return <nav data-slot="top-bar-nav" className={cn('flex min-w-0 items-stretch gap-0.5 self-stretch lg:gap-1', className)} {...props} />
}
