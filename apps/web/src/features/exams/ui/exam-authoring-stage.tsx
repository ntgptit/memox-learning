import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import { EXAM_FLOAT_TRAY, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN } from './exam-blocks'

export function ExamAuthoringStage({
  part = 'band',
  labelledBy,
  tray,
  children,
  className,
  bandClassName,
}: {
  part?: string
  labelledBy?: string
  tray?: ReactNode
  children: ReactNode
  className?: string
  bandClassName?: string
}) {
  const hasTray = tray !== undefined && tray !== null && tray !== false
  return (
    <div className={cn(EXAM_STAGE_COLUMN, className)}>
      <section
        aria-labelledby={labelledBy}
        data-part={part}
        className={cn(
          EXAM_STAGE_BAND,
          'px-4 pt-4 md:px-10 md:pt-7',
          hasTray ? 'pb-8 md:pb-12' : 'pb-6 md:pb-8',
          bandClassName,
        )}
      >
        {children}
      </section>
      {hasTray ? <div className={EXAM_FLOAT_TRAY}>{tray}</div> : null}
    </div>
  )
}
