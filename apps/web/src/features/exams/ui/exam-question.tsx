import { BanIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useT } from '@/shared/hooks/use-t'
import { isPassageText, pointsLayout, REVIEW_PICTURE_CLASS } from '@/shared/lib/exam-text'
import { cn } from '@/shared/lib/utils'

import type { HighlightTone, TextHighlight } from '../domain/exam-annotations'
import { hasSharedPassage, hasSharedPicture, MAX_FILL_ANSWER_LENGTH, type AnswerValue, type ExamGroup, type ExamOption, type QuestionStep, type RightAnswer } from '../domain/exam-model'

import { ExamHighlightPassage } from './exam-highlight-passage'
import { ExamPicture } from './exam-picture'
import { ExamText } from './exam-text'

export { ExamText } from './exam-text'

const SHARED_POINTS = '각 '
const POINTS_UNIT = '점'

function groupPoints(group: ExamGroup) {
  return pointsLayout(
    group.questions.map((question) => question.points),
    group.format !== null,
  )
}

function Bubble({ position, tone }: { position: number; tone: 'idle' | 'chosen' | 'right' | 'wrong' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-full border type-label tabular-nums sm:size-7',
        tone === 'idle' && 'border-object-sheet-mark text-pillar-exam-foreground',
        tone === 'chosen' && 'border-primary bg-primary text-primary-foreground',
        tone === 'right' && 'border-success bg-success text-success-foreground',
        tone === 'wrong' && 'border-destructive bg-destructive text-destructive-foreground',
      )}
    >
      {position}
    </span>
  )
}

export function ExamGroupInstruction({ group }: { group: ExamGroup }) {
  const shared = groupPoints(group).groupSuffix
  if (group.instruction === '') return null
  return (
    <ExamText
      as="p"
      text={group.instruction}
      freeText
      className="min-w-0 break-keep type-item text-pillar-exam-foreground"
      trailing={shared === null ? undefined : <span className="whitespace-nowrap">{` (${SHARED_POINTS}${shared}${POINTS_UNIT})`}</span>}
    />
  )
}

export function ExamGroupExample({ group }: { group: ExamGroup }) {
  if (group.example === null) return null
  const { answer } = group.example
  const cols = group.questions[0]?.optionColumns
  const exampleColumns = cols === 1 ? 'grid-cols-1' : cols === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface-tint px-5 py-4">
      <ExamText text={group.example.stem} className="type-body" />
      <ol className={cn('grid gap-2', exampleColumns)}>
        {group.example.options.map((option, index) => (
          <li key={index} className="flex items-center gap-2 type-body">
            <Bubble position={index + 1} tone={answer === index + 1 ? 'chosen' : 'idle'} />
            <ExamText text={option} />
          </li>
        ))}
      </ol>
    </div>
  )
}

export interface PassageHighlightProps {
  highlights?: readonly TextHighlight[]
  onAddHighlight?: (start: number, end: number, tone: HighlightTone) => void
  onRemoveHighlight?: (id: string) => void
}

export function ExamGroupPassage({
  group,
  lead = false,
  framed = true,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
}: { group: ExamGroup; lead?: boolean; framed?: boolean } & PassageHighlightProps) {
  const t = useT()
  if (!hasSharedPassage(group)) return null
  const interactive = highlights !== undefined || onAddHighlight !== undefined
  return (
    <div aria-label={t('exam.question.passage')} className={cn(lead ? 'type-lead' : 'type-body', framed && group.kind === 'passage' && 'rounded-2xl border border-border bg-surface-tint px-5 py-4')}>
      {interactive ? (
        <ExamHighlightPassage text={group.body} highlights={highlights} onAddHighlight={onAddHighlight} onRemoveHighlight={onRemoveHighlight} />
      ) : (
        <ExamText text={group.body} />
      )}
    </div>
  )
}

export function ExamGroupPicture({ group, mediaUrls }: { group: ExamGroup; mediaUrls: Readonly<Record<string, string>> }) {
  const t = useT()
  if (group.media === null || !hasSharedPicture(group)) return null
  return <ExamPicture src={mediaUrls[group.media.id]} alt={t('exam.question.groupPicture')} className={cn('self-start rounded-xl object-contain', REVIEW_PICTURE_CLASS.stem)} />
}

export function ExamGroupBlock({
  group,
  mediaUrls,
  sharedHeader,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
}: { sharedHeader?: ReactNode; group: ExamGroup; mediaUrls: Readonly<Record<string, string>> } & PassageHighlightProps) {
  const picture = group.media !== null && hasSharedPicture(group) ? mediaUrls[group.media.id] : undefined
  if (!sharedHeader && group.instruction === '' && group.example === null && !hasSharedPassage(group) && picture === undefined) return null
  return (
    <div className="flex flex-col gap-4">
      <ExamGroupInstruction group={group} />
      <ExamGroupExample group={group} />
      {sharedHeader}
      <ExamGroupPassage group={group} highlights={highlights} onAddHighlight={onAddHighlight} onRemoveHighlight={onRemoveHighlight} />
      <ExamGroupPicture group={group} mediaUrls={mediaUrls} />
    </div>
  )
}

export interface ExamAnswersProps {
  step: QuestionStep
  mediaUrls: Readonly<Record<string, string>>
  answer: AnswerValue | null
  onAnswer?: (answer: AnswerValue | null) => void
  locked?: boolean
  right?: RightAnswer | null
  eliminated?: readonly number[]
  onToggleEliminated?: (optionIndex: number) => void
}

function optionTone(option: ExamOption, answer: AnswerValue | null, right: RightAnswer | null | undefined): 'idle' | 'chosen' | 'right' | 'wrong' {
  const chosen = answer === option.position
  if (typeof right === 'number') {
    if (option.position === right) return 'right'
    if (chosen) return 'wrong'
    return 'idle'
  }
  return chosen ? 'chosen' : 'idle'
}

export function ExamAnswers({ step, mediaUrls, answer, onAnswer, locked = false, right, eliminated, onToggleEliminated }: ExamAnswersProps) {
  const t = useT()
  const { question } = step
  const frozen = locked || onAnswer === undefined
  if (question.type === 'fill') {
    return (
      <div className="flex flex-col gap-2">
        <Input
          aria-label={t('exam.question.heading', { number: question.number, points: question.points })}
          placeholder={t('exam.question.fillPlaceholder')}
          value={typeof answer === 'string' ? answer : ''}
          maxLength={MAX_FILL_ANSWER_LENGTH}
          onChange={(event) => onAnswer?.(event.target.value.slice(0, MAX_FILL_ANSWER_LENGTH))}
          disabled={frozen}
          lang="ko"
          className="max-w-md"
        />
        {Array.isArray(right) ? <p className="type-meta text-success">{t('exam.question.accepted', { answers: right.join(', ') })}</p> : null}
      </div>
    )
  }
  return (
    <div className="@container min-w-0">
      <RadioGroup
        aria-label={t('exam.question.heading', { number: question.number, points: question.points })}
        value={typeof answer === 'number' ? String(answer) : ''}
        onValueChange={(value: string) => {
          const next = Number(value)
          if (eliminated?.includes(next)) return
          onAnswer?.(next)
        }}
        disabled={frozen}
        className={cn('grid items-stretch gap-3', question.optionColumns === 2 && '@lg:grid-cols-2', question.optionColumns === 4 && '@lg:grid-cols-2 @3xl:grid-cols-4')}
      >
        {question.options.map((option) => {
          const tone = optionTone(option, answer, right)
          const picture = option.media === null ? undefined : mediaUrls[option.media.id]
          const imageOnly = step.group.format?.optionKind === 'image' && picture !== undefined
          const crossed = eliminated?.includes(option.position) === true
          const canStrike = !frozen && onToggleEliminated !== undefined
          const item = (
            <RadioGroupItem
              key={option.position}
              value={String(option.position)}
              variant="choice"
              disabled={crossed}
              tone={tone === 'right' ? 'right' : tone === 'wrong' ? 'wrong' : 'none'}
              className={cn(canStrike && 'flex-1', crossed && 'opacity-55 transition-opacity duration-150 motion-reduce:transition-none')}
            >
              <Bubble position={option.position} tone={tone} />
              <span className={cn('flex min-w-0 flex-1 flex-col gap-2 sm:mt-0.5', crossed && 'line-through')}>
                {option.media === null ? null : <ExamPicture src={picture} alt={imageOnly ? option.body : ''} inline className={cn('rounded-lg object-contain', REVIEW_PICTURE_CLASS.option)} />}
                {imageOnly ? (
                  option.body.trim() === '' ? <span className="sr-only type-body">{t('admin.exams.author.question.optionText', { index: option.position })}</span> : null
                ) : option.body.trim() === '' ? (
                  <span className="sr-only type-body">{t('admin.exams.author.question.optionText', { index: option.position })}</span>
                ) : (
                  <ExamText text={option.body} freeText className="block min-w-0 text-balance type-body" />
                )}
                {tone === 'right' ? <span className="type-label">{t('exam.question.right')}</span> : tone === 'wrong' ? <span className="type-label">{t('exam.question.yoursWrong')}</span> : null}
              </span>
            </RadioGroupItem>
          )
          if (!canStrike) return item
          return (
            <div key={option.position} className="flex items-center gap-1 sm:gap-1.5">
              {item}
              <Button
                type="button"
                variant={crossed ? 'secondary' : 'quiet'}
                size="icon-sm"
                aria-pressed={crossed}
                aria-label={t(crossed ? 'exam.option.unstrike' : 'exam.option.strike', { position: option.position })}
                onClick={() => {
                  if (!crossed && answer === option.position) onAnswer?.(null)
                  onToggleEliminated(option.position)
                }}
                className={cn('shrink-0', !crossed && 'text-muted-foreground/60 hover:text-foreground')}
              >
                <BanIcon aria-hidden="true" className="size-4" />
              </Button>
            </div>
          )
        })}
      </RadioGroup>
    </div>
  )
}

export function ExamQuestionHead({ step, mediaUrls }: { step: QuestionStep; mediaUrls: Readonly<Record<string, string>> }) {
  const t = useT()
  const { question, group } = step
  const pictureMedia = question.media !== null && question.media.kind !== 'audio' ? question.media : null
  const hidden = group.format?.promptMode === 'hidden'
  return (
    <div className="flex flex-col gap-3">
      <p className="flex min-w-0 gap-2 type-item text-foreground">
        <span className="shrink-0 tabular-nums">{question.number}.</span>
        {hidden || question.prompt === '' ? null : <ExamText text={question.prompt} freeText className="min-w-0" />}
        {groupPoints(group).perQuestion ? <span lang="ko" className="shrink-0 whitespace-nowrap">{`(${question.points}${POINTS_UNIT})`}</span> : null}
      </p>
      {question.stemBoxes.map((box, index) => (
        <div key={index} className={cn('min-w-0 type-body', isPassageText(box) ? 'rounded-2xl border border-border bg-surface-tint px-5 py-4' : 'rounded-xl border border-border bg-surface-tint px-4 py-2.5')}>
          <ExamText text={box} freeText className="min-w-0" />
        </div>
      ))}
      {pictureMedia === null ? null : <ExamPicture src={mediaUrls[pictureMedia.id]} alt={t('exam.question.picture', { number: question.number })} className={cn('self-start rounded-xl object-contain', REVIEW_PICTURE_CLASS.stem)} />}
    </div>
  )
}

export function ExamSolution({ explanation, transcript, note }: { explanation: string; transcript: string; note: string | null }) {
  const t = useT()
  if (explanation === '' && transcript === '' && (note === null || note === '')) return null
  return (
    <section aria-label={t('exam.question.explanation')} data-part="att/explain" className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-tint px-5 py-4 md:px-6">
      {explanation === '' ? null : (
        <div className="flex flex-col gap-1.5">
          <h3 className="type-item text-foreground">{t('exam.question.explanation')}</h3>
          <ExamText text={explanation} className="type-body text-muted-foreground" />
        </div>
      )}
      {transcript === '' ? null : (
        <div className="flex flex-col gap-1.5">
          <h3 className="type-item text-foreground">{t('exam.question.transcript')}</h3>
          <ExamText text={transcript} className="type-body text-muted-foreground" />
        </div>
      )}
      {note === null || note === '' ? null : (
        <p className="border-t border-border pt-3 type-meta text-muted-foreground">
          {t('exam.note.yours')} {note}
        </p>
      )}
    </section>
  )
}
