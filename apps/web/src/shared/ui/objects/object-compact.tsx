import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export type ObjectCompactFit = 'wide' | 'small' | 'upright'

const ZOOM: Readonly<Record<ObjectCompactFit, string>> = {
  wide: 'max-md:w-full max-md:zoom-compact-wide',
  small: 'max-md:w-full max-md:zoom-compact-small',
  upright: 'max-md:zoom-compact-upright',
}

export function ObjectCompact({ fit = 'wide', children, className }: { fit?: ObjectCompactFit; children: ReactNode; className?: string }) {
  return (
    <div data-slot="object-compact" data-fit={fit} aria-hidden="true" className={cn('shrink-0', ZOOM[fit], className)}>
      {children}
    </div>
  )
}
