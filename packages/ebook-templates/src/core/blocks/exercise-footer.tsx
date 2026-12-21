import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import { useHost } from '../kit/context.tsx'
import { BookGradeBadge, BookInlineResetConfirm } from '../primitives/index.ts'
import type { EbookAnswerValue, EbookBlockGradeResult, EbookItemGradeStatus } from '../schema/index.ts'

export function isAnswered(value: EbookAnswerValue | undefined): boolean {
  if (!value) return false
  switch (value.kind) {
    case 'text':
      return value.value.trim().length > 0
    case 'choice':
      return value.optionIds.length > 0
    case 'match':
      return value.optionId !== null && value.optionId.length > 0
    case 'order':
      return value.optionIds.length > 0
  }
}

export function isCheckableStatus(status: EbookItemGradeStatus | undefined): boolean {
  return status !== 'unavailable_media' && status !== 'draft'
}

export function answerSignature(answers: Record<string, EbookAnswerValue | undefined>): string {
  return JSON.stringify(
    Object.entries(answers)
      .filter(([, value]) => isAnswered(value))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  )
}

export interface ResetConfirmState {
  showResetConfirm: boolean
  resetAnchorRef: RefObject<HTMLSpanElement | null>
  askReset: () => void
  cancelReset: () => void
  clearReset: () => void
}

export function useResetConfirm(currentSignature: string, canReset: boolean): ResetConfirmState {
  const [confirmResetSignature, setConfirmResetSignature] = useState<string | null>(null)
  const resetAnchorRef = useRef<HTMLSpanElement | null>(null)
  const restoreResetFocusRef = useRef(false)
  const showResetConfirm = confirmResetSignature !== null && canReset && confirmResetSignature === currentSignature

  useEffect(() => {
    if (showResetConfirm || !restoreResetFocusRef.current) return
    restoreResetFocusRef.current = false
    resetAnchorRef.current?.querySelector('button')?.focus()
  }, [showResetConfirm])

  return {
    showResetConfirm,
    resetAnchorRef,
    askReset: () => setConfirmResetSignature(currentSignature),
    cancelReset: () => {
      restoreResetFocusRef.current = true
      setConfirmResetSignature(null)
    },
    clearReset: () => setConfirmResetSignature(null),
  }
}

export function ExerciseFooter({
  showCheckButton,
  pendingCheckableCount,
  anyChecked,
  canReset,
  resetCount,
  reset,
  onCheck,
  onConfirmReset,
  grade,
  unavailableMediaCount,
  showScore,
}: {
  showCheckButton: boolean
  pendingCheckableCount: number
  anyChecked: boolean
  canReset: boolean
  resetCount: number
  reset: ResetConfirmState
  onCheck: () => void
  onConfirmReset: () => void
  grade: EbookBlockGradeResult | null
  unavailableMediaCount: number
  showScore: boolean
}): ReactNode {
  const host = useHost()
  const { showResetConfirm, resetAnchorRef, askReset, cancelReset } = reset
  if (!showCheckButton && !canReset && !grade && unavailableMediaCount === 0) return null
  return (
    <div data-exercise-footer="" className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--eb-paper-edge)]/70 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {showCheckButton ? (
          <host.controls.Button
            size="md"
            disabled={pendingCheckableCount === 0}
            variant={pendingCheckableCount > 0 ? 'primary' : anyChecked ? 'outline' : 'secondary'}
            onClick={onCheck}
          >
            {host.t('ebook.exercise.check')}
          </host.controls.Button>
        ) : null}
        {canReset ? (
          showResetConfirm ? (
            <BookInlineResetConfirm
              prompt={host.t('ebook.exercise.resetConfirmPrompt', { count: resetCount })}
              confirmLabel={host.t('ebook.exercise.resetConfirmAction')}
              cancelLabel={host.t('ebook.exercise.resetCancelAction')}
              onConfirm={onConfirmReset}
              onCancel={cancelReset}
            />
          ) : (
            <span ref={resetAnchorRef} className="inline-flex">
              <host.controls.Button size="sm" variant="quiet" onClick={askReset}>
                {host.t('ebook.exercise.reset')}
              </host.controls.Button>
            </span>
          )
        ) : null}
      </div>
      {showScore && ((grade !== null && grade.gradableCount > 0) || unavailableMediaCount > 0) ? (
        <div className="flex flex-wrap items-center gap-2">
          {grade !== null && grade.gradableCount > 0 ? (
            <BookGradeBadge
              status={grade.correctCount === grade.gradableCount ? 'correct' : 'draft'}
              label={host.t('ebook.exercise.score', { correct: grade.correctCount, total: grade.gradableCount })}
            />
          ) : null}
          {unavailableMediaCount > 0 ? (
            <BookGradeBadge status="unavailable_media" label={host.t('ebook.exercise.unavailableMedia', { count: unavailableMediaCount })} />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
