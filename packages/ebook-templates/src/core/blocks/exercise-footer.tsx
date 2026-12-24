import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import { useHost, useKit } from '../kit/context.tsx'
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
  hasUnrevealedWrong = false,
  onRevealAnswers,
  statusAnnouncement,
  grade,
  scoreOverride,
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
  hasUnrevealedWrong?: boolean
  onRevealAnswers?: () => void
  statusAnnouncement?: string
  grade: EbookBlockGradeResult | null
  scoreOverride?: { correct: number; total: number } | null
  unavailableMediaCount: number
  showScore: boolean
}): ReactNode {
  const host = useHost()
  const { idleCheckButton } = useKit().strategies.exerciseBehavior
  const { showResetConfirm, resetAnchorRef, askReset, cancelReset } = reset
  const effectiveScore =
    scoreOverride ?? (grade !== null && grade.gradableCount > 0 ? { correct: grade.correctCount, total: grade.gradableCount } : null)
  if (!showCheckButton && !canReset && !grade && unavailableMediaCount === 0) return null
  const checkDisabled = pendingCheckableCount === 0
  return (
    <div data-exercise-footer="" lang={host.uiLang} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--eb-paper-edge)]/70 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {showCheckButton ? (
          <span data-action="check" data-disabled={checkDisabled ? 'true' : undefined} className="inline-flex">
            <host.controls.Button
              size="md"
              disabled={checkDisabled && idleCheckButton === 'disabled'}
              ariaDisabled={checkDisabled && idleCheckButton === 'reachable'}
              dataAction="check"
              variant={pendingCheckableCount > 0 ? 'primary' : anyChecked ? 'outline' : 'secondary'}
              onClick={() => {
                if (!checkDisabled) onCheck()
              }}
            >
              {host.t('ebook.exercise.check')}
            </host.controls.Button>
          </span>
        ) : null}
        {hasUnrevealedWrong && onRevealAnswers ? (
          <span data-action="reveal-answers" className="inline-flex">
            <host.controls.Button
              size="sm"
              dataAction="reveal-answers"
              variant="outline"
              onClick={onRevealAnswers}
            >
              {host.t('ebook.exercise.showAnswers')}
            </host.controls.Button>
          </span>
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
            <span ref={resetAnchorRef} data-action="reset" className="inline-flex">
              <host.controls.Button size="sm" dataAction="reset" variant="quiet" onClick={askReset}>
                {host.t('ebook.exercise.reset')}
              </host.controls.Button>
            </span>
          )
        ) : null}
      </div>
      {showScore && (effectiveScore !== null || unavailableMediaCount > 0) ? (
        <div className="flex flex-wrap items-center gap-2">
          {effectiveScore !== null ? (
            <BookGradeBadge
              status={effectiveScore.correct === effectiveScore.total ? 'correct' : 'draft'}
              label={host.t('ebook.exercise.score', { correct: effectiveScore.correct, total: effectiveScore.total })}
            />
          ) : null}
          {unavailableMediaCount > 0 ? (
            <BookGradeBadge status="unavailable_media" label={host.t('ebook.exercise.unavailableMedia', { count: unavailableMediaCount })} />
          ) : null}
        </div>
      ) : null}
      {showCheckButton || showScore ? (
        <div role="status" aria-live="polite" className="sr-only">
          {statusAnnouncement ?? ''}
        </div>
      ) : null}
    </div>
  )
}
