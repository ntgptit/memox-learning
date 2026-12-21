import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

const STAGE_GLOW = {
  class: 'bg-stage-class',
  exam: 'bg-stage-exam',
} as const

export const CLASS_STAGE_PILL =
  'inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 type-label text-foreground'

export function ClassStage({
  part,
  labelledBy,
  glow = 'class',
  tray,
  children,
  className,
  bandClassName,
}: {
  part?: string
  labelledBy?: string
  glow?: keyof typeof STAGE_GLOW
  tray?: ReactNode
  children: ReactNode
  className?: string
  bandClassName?: string
}) {
  const hasTray = tray !== undefined && tray !== null && tray !== false
  return (
    <div className={cn('relative mx-auto w-full max-w-312 md:px-6 md:pt-4', className)}>
      <section
        aria-labelledby={labelledBy}
        data-part={part}
        className={cn(
          'dark scheme-stage overflow-x-clip bg-stage rounded-b-4xl px-4 pt-4 text-foreground shadow-paper-lift md:rounded-4xl md:px-10 md:pt-7',
          STAGE_GLOW[glow],
          hasTray ? 'pb-8 md:pb-12' : 'pb-6 md:pb-10',
          bandClassName,
        )}
      >
        {children}
      </section>
      {hasTray ? <div className="relative mx-4 -mt-6 md:mx-10 md:-mt-10">{tray}</div> : null}
    </div>
  )
}
