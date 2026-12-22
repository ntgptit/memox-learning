import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

import type { AttemptAnnotations, HighlightTone } from '../domain/exam-annotations'
import type { AnswerValue } from '../domain/exam-model'

import type { AttemptMenuProps } from './exam-attempt-bars'
import { Feedback, type AttemptQuestion } from './exam-attempt-dialogs'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead } from './exam-question'
import { QuestionTools } from './exam-room'

function CheckAction({ primary = true, disabled, checking, onCheck }: { primary?: boolean; disabled: boolean; checking: boolean; onCheck: () => void }) {
  const t = useT()
  return (
    <div className="flex justify-end">
      <Button variant={primary ? 'default' : 'outline'} onClick={onCheck} disabled={disabled}>
        {checking ? <Spinner data-icon="inline-start" /> : null}
        {t('exam.attempt.check')}
      </Button>
    </div>
  )
}

export interface AttemptQuestionCardProps {
  interaction: 'check' | 'save'
  items: readonly AttemptQuestion[]
  question: AttemptQuestion
  shared: boolean
  roomLocked: boolean
  checking: boolean
  checkingRef?: string | null
  mediaUrls: Readonly<Record<string, string>>
  toolsTrailing?: ReactNode
  menu: AttemptMenuProps
  annotations?: {
    data: AttemptAnnotations
    onToggleEliminated: (questionRef: string, optionIndex: number) => void
    onAddHighlight: (scopeKey: string, start: number, end: number, tone: HighlightTone) => void
    onRemoveHighlight: (scopeKey: string, id: string) => void
  }
  onAnswer: (answer: AnswerValue | null, ref?: string) => void
  onToggleBookmark: (ref?: string) => void
  onOpenNote: (item: AttemptQuestion) => void
  onCheck: (ref?: string) => void
}

export function AttemptQuestionCard({
  interaction,
  items,
  question,
  shared,
  roomLocked,
  checking,
  checkingRef,
  mediaUrls,
  toolsTrailing,
  menu,
  annotations,
  onAnswer,
  onToggleBookmark,
  onOpenNote,
  onCheck,
}: AttemptQuestionCardProps) {
  const t = useT()
  const { group } = question.step
  const multi = items.length > 1
  const locked = roomLocked || question.checked
  const passageScope = `group:${group.ref}`
  const passageHighlights = annotations?.data.highlights[passageScope]
  const onAddHighlight = annotations === undefined ? undefined : (start: number, end: number, tone: HighlightTone) => annotations.onAddHighlight(passageScope, start, end, tone)
  const onRemoveHighlight = annotations === undefined ? undefined : (id: string) => annotations.onRemoveHighlight(passageScope, id)

  if (multi) {
    const firstUncheckedRef = items.find((candidate) => !candidate.checked)?.step.question.ref ?? null
    return (
      <SectionSurface radius="lg" data-part="att/qsheet" className="flex min-w-0 flex-col gap-6 p-4 sm:p-5 md:p-6 xl:p-7">
        {shared ? null : (
          <ExamGroupBlock group={group} mediaUrls={mediaUrls} highlights={passageHighlights} onAddHighlight={onAddHighlight} onRemoveHighlight={onRemoveHighlight} />
        )}
        {items.map((item, position) => {
          const ref = item.step.question.ref
          const itemChecking = checkingRef === undefined ? checking : checkingRef === ref
          const itemLocked = roomLocked || item.checked || itemChecking
          const groupTranscript = items.every((candidate) => candidate.checked)
            ? (items.find((candidate) => candidate.revealed !== null && candidate.revealed.transcript !== '')?.revealed?.transcript ?? '')
            : ''
          return (
            <section key={ref} data-question-ref={ref} aria-label={t('exam.result.questionNumber', { number: item.step.question.number })} className={position === 0 ? 'flex min-w-0 flex-col gap-5' : 'flex min-w-0 flex-col gap-5 border-t border-border pt-6'}>
              <div className="border-b border-border pb-4">
                <QuestionTools bookmarked={item.bookmarked} onToggleBookmark={() => onToggleBookmark(ref)} hasNote={item.note !== ''} onNote={() => onOpenNote(item)} trailing={position === 0 ? toolsTrailing : undefined} menu={position === 0 ? menu : undefined} />
              </div>
              <ExamQuestionHead step={item.step} mediaUrls={mediaUrls} />
              <ExamAnswers
                step={item.step}
                mediaUrls={mediaUrls}
                answer={item.answer}
                onAnswer={(value) => onAnswer(value, ref)}
                locked={itemLocked}
                right={item.checked ? item.revealed?.rightAnswer : null}
                eliminated={annotations?.data.eliminated[ref]}
                onToggleEliminated={annotations === undefined ? undefined : (optionIndex) => annotations.onToggleEliminated(ref, optionIndex)}
              />
              {interaction === 'check' && !item.checked && !roomLocked ? <CheckAction primary={ref === firstUncheckedRef} disabled={item.answer === null || itemChecking} checking={itemChecking} onCheck={() => onCheck(ref)} /> : null}
              <Feedback question={item} transcriptOverride={position === items.length - 1 ? groupTranscript : ''} />
            </section>
          )
        })}
      </SectionSurface>
    )
  }

  return (
    <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-6 p-4 sm:p-5 md:p-6 xl:p-7">
      <div className="border-b border-border pb-4">
        <QuestionTools bookmarked={question.bookmarked} onToggleBookmark={() => onToggleBookmark()} hasNote={question.note !== ''} onNote={() => onOpenNote(question)} trailing={toolsTrailing} menu={menu} />
      </div>
      <section aria-label={t('exam.result.questionNumber', { number: question.step.question.number })} data-part="att/qsheet" className="flex min-w-0 flex-col gap-5">
        {shared ? null : (
          <ExamGroupBlock group={group} mediaUrls={mediaUrls} highlights={passageHighlights} onAddHighlight={onAddHighlight} onRemoveHighlight={onRemoveHighlight} />
        )}
        <ExamQuestionHead step={question.step} mediaUrls={mediaUrls} />
        <ExamAnswers
          step={question.step}
          mediaUrls={mediaUrls}
          answer={question.answer}
          onAnswer={(value) => onAnswer(value)}
          locked={locked || checking}
          right={question.checked ? question.revealed?.rightAnswer : null}
          eliminated={annotations?.data.eliminated[question.step.question.ref]}
          onToggleEliminated={annotations === undefined ? undefined : (optionIndex) => annotations.onToggleEliminated(question.step.question.ref, optionIndex)}
        />
      </section>
      {interaction === 'check' && !locked ? <CheckAction disabled={question.answer === null || checking} checking={checking} onCheck={() => onCheck()} /> : null}
      <Feedback question={question} />
    </SectionSurface>
  )
}
