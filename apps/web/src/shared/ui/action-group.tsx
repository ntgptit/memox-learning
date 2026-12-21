import { useRef, type ComponentProps } from 'react'

import { useActionGroupLayout } from '@/shared/hooks/use-action-group-layout'
import { cn } from '@/shared/lib/utils'

export function ActionGroup({ className, ...props }: ComponentProps<'div'>) {
  const ref = useRef<HTMLDivElement>(null)
  useActionGroupLayout(ref)
  return (
    <div
      ref={ref}
      data-slot="action-group"
      className={cn('flex w-full min-w-0 flex-row items-center gap-3 data-stacked:flex-col data-stacked:items-stretch data-stacked:*:w-full', className)}
      {...props}
    />
  )
}
