import type { ReactNode } from 'react'

import type { EbookItemGradeStatus } from '../schema/index.ts'

export interface BookGradeBadgeProps {
  status: EbookItemGradeStatus | undefined
  label?: string
}

function StatusGlyph({ status }: { status: Exclude<EbookItemGradeStatus, 'unanswered'> }): ReactNode {
  if (status === 'correct') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    )
  }
  if (status === 'incorrect') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    )
  }
  if (status === 'draft') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <circle cx="12" cy="16" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function BookGradeBadge({ status, label }: BookGradeBadgeProps): ReactNode {
  if (!status || status === 'unanswered' || !label) return null
  return (
    <span
      data-grade-badge={status}
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-tight"
    >
      <StatusGlyph status={status} />
      <span>{label}</span>
    </span>
  )
}
