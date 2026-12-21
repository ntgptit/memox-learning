import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

export function TabBar({ className, children, ...props }: ComponentProps<'nav'>) {
  return (
    <nav data-slot="tab-bar" data-chrome="tabs" className={cn('sticky bottom-0 z-30 border-t border-border bg-tab-bar pb-safe md:hidden', className)} {...props}>
      <div className="grid h-16 grid-cols-5">{children}</div>
    </nav>
  )
}

export function TabBarItemContent({ icon: Icon, label, active }: { icon: LucideIcon; label: string; active: boolean }) {
  return (
    <>
      <span aria-hidden="true" className={cn('grid h-7 w-13 max-w-full place-items-center rounded-full', active ? 'bg-accent' : '')}>
        <Icon className="size-5.5" />
      </span>
      <span className="max-w-full truncate">{label}</span>
    </>
  )
}
