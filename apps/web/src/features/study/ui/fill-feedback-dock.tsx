import { CheckIcon, EyeIcon, XIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { sectionSurfaceClassName } from '@/shared/ui'

export type FillFeedbackKind = 'wrong' | 'revealed' | 'correct'

const MARK = { wrong: XIcon, revealed: EyeIcon, correct: CheckIcon } as const

const TEXT = {
  wrong: { title: 'study.fill.feedback.wrong', hint: 'study.fill.feedback.wrongHint' },
  correct: { title: 'study.fill.feedback.correct', hint: 'study.fill.feedback.correctHint' },
  revealed: { title: 'study.fill.feedback.revealed', hint: 'study.fill.feedback.revealedHint' },
} as const

const TONE: Record<FillFeedbackKind, { dock: string; mark: string; title: string }> = {
  wrong: { dock: 'rounded-3xl border border-destructive/25 bg-destructive-muted p-4', mark: 'bg-destructive/15 text-destructive', title: 'text-destructive' },
  correct: { dock: 'rounded-3xl border border-success/25 bg-success-muted p-4', mark: 'bg-success/15 text-success motion-safe:animate-pop', title: 'text-success' },
  revealed: { dock: sectionSurfaceClassName({ density: 'compact', radius: 'lg', className: 'p-4' }), mark: 'bg-chip text-foreground', title: 'text-foreground' },
}

export interface FillFeedbackDockProps {
  kind: FillFeedbackKind
  minHeight: number | null
  children?: ReactNode
  actions?: ReactNode
}

export function FillFeedbackDock({ kind, minHeight, children, actions }: FillFeedbackDockProps) {
  const t = useT()
  const Mark = MARK[kind]
  const tone = TONE[kind]
  return (
    <div
      data-slot="fill-feedback-dock"
      data-surface={kind === 'revealed' ? 'raised' : undefined}
      data-feedback-dock={kind}
      style={minHeight === null ? undefined : { minHeight }}
      className={cn('flex w-full flex-col justify-between gap-4', tone.dock)}
    >
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
        <div className="flex items-center gap-2">
          <span data-feedback-mark="" aria-hidden="true" className={cn('flex size-9 items-center justify-center rounded-full', tone.mark)}>
            <Mark className="size-5" />
          </span>
          <p className={cn('type-item', tone.title)}>{t(TEXT[kind].title)}</p>
        </div>
        <p className="text-muted-foreground type-meta">{t(TEXT[kind].hint)}</p>
        {children}
      </div>
      {actions === undefined ? null : <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}
