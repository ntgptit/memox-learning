import type { ReactNode } from 'react'

import { useHost } from '../../core/kit/context.tsx'
import type { InlineChoiceMarkProps } from '../../core/strategies/contracts.ts'

const MARK_CLASS = 'ml-1 font-bold text-[var(--eb-grade-correct-ink)]'

/** Tick or spoken note on a choice inside a sentence after checking. */
export function KgiuInlineChoiceMark({ state }: InlineChoiceMarkProps): ReactNode {
  const host = useHost()
  if (state === 'wrong') return <span className="sr-only"> {host.t('ebook.grade.incorrect')}</span>
  if (state === 'correct') {
    return (
      <span aria-hidden="true" className={MARK_CLASS}>
        ✓
      </span>
    )
  }
  return (
    <span data-revealed-correct="" className={MARK_CLASS}>
      ✓<span className="sr-only"> {host.t('ebook.exercise.correctOptionMark')}</span>
    </span>
  )
}
