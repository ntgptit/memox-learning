import { ChevronLeftIcon, RotateCcwIcon } from 'lucide-react'
import { useId } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import type { AssignForm } from '../domain/assignment-form'

import type { AssignableExam } from './assign-exam-types'

const NO_DUE = 'none'
const UNLIMITED = 'unlimited'

export interface AssignExamSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  step: 1 | 2
  onStepChange: (step: 1 | 2) => void
  exams: { status: 'loading' | 'error' | 'ready'; list: readonly AssignableExam[]; onRetry: () => void }
  versionId: string | null
  onVersionChange: (versionId: string) => void
  form: AssignForm
  onFormChange: (form: AssignForm) => void
  days: readonly string[]
  times: readonly string[]
  attemptChoices: readonly number[]
  members: readonly { userId: string; name: string }[]
  targets: ReadonlySet<string> | null
  onTargetsChange: (targets: ReadonlySet<string> | null) => void
  error: string | null
  pending: boolean
  onGive: () => void
}

function ExamStep(props: AssignExamSheetProps) {
  const t = useT()
  const { exams, versionId, onVersionChange } = props
  if (exams.status === 'loading') return <Skeleton className="h-20" />
  if (exams.status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t('class.assign.examsError')}</AlertTitle>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={exams.onRetry}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            {t('common.retry')}
          </Button>
        </AlertAction>
      </Alert>
    )
  }
  if (exams.list.length === 0) {
    return (
      <Alert>
        <AlertTitle>{t('class.assign.noExams')}</AlertTitle>
        <AlertDescription>{t('class.assign.noExamsHint')}</AlertDescription>
      </Alert>
    )
  }
  return (
    <RadioGroup aria-label={t('class.assign.exam')} value={versionId ?? ''} onValueChange={(value: unknown) => typeof value === 'string' && onVersionChange(value)}>
      {exams.list.map((exam) => (
        <RadioGroupItem key={exam.versionId} variant="choice" value={exam.versionId}>
          <span className="flex min-w-0 flex-col gap-0.5 text-left">
            <span className="type-item">{exam.title}</span>
            <span className="type-meta text-muted-foreground">
              {t('class.assign.examKind', { kind: exam.mode, detail: t('class.assign.examDetail', { format: exam.formatName, questions: exam.questionCount, minutes: exam.minutes }) })}
            </span>
          </span>
        </RadioGroupItem>
      ))}
    </RadioGroup>
  )
}

function SettingsStep(props: AssignExamSheetProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const opensId = useId()
  const { form, onFormChange, days, times, attemptChoices, members, targets, onTargetsChange } = props
  const one = (value: string[]) => value[0]
  return (
    <div className="flex flex-col gap-5">
      <Field>
        <FieldLabel>{t('class.assign.mode')}</FieldLabel>
        <p className="type-body text-foreground">{t('class.assign.modeFixed', { mode: form.mode })}</p>
      </Field>
      <FieldSet>
        <FieldLegend>{t('class.assign.audience')}</FieldLegend>
        <ToggleGroup aria-label={t('class.assign.audience')} value={[targets === null ? 'all' : 'some']} onValueChange={(value: string[]) => onTargetsChange(one(value) === 'some' ? new Set(members.map((member) => member.userId)) : null)}>
          <ToggleGroupItem value="all">{t('class.assign.wholeClass')}</ToggleGroupItem>
          <ToggleGroupItem value="some">{t('class.assign.someLearners')}</ToggleGroupItem>
        </ToggleGroup>
        {targets === null ? null : (
          <>
            <FieldDescription>{t('class.assign.someHint', { count: targets.size })}</FieldDescription>
            <ul className="flex flex-col gap-1">
              {members.map((member) => (
                <li key={member.userId} className="flex min-h-11 items-center gap-3">
                  <Checkbox
                    id={`${opensId}-${member.userId}`}
                    checked={targets.has(member.userId)}
                    onCheckedChange={(checked: boolean) => {
                      const next = new Set(targets)
                      if (checked) next.add(member.userId)
                      else next.delete(member.userId)
                      onTargetsChange(next)
                    }}
                  />
                  <Label htmlFor={`${opensId}-${member.userId}`}>{member.name}</Label>
                </li>
              ))}
            </ul>
          </>
        )}
      </FieldSet>
      <Field>
        <FieldLabel htmlFor={opensId}>{t('class.assign.opensAt')}</FieldLabel>
        <Input id={opensId} type="datetime-local" value={form.opensAt ?? ''} onChange={(event) => onFormChange({ ...form, opensAt: event.target.value === '' ? null : event.target.value })} />
        <FieldDescription>{t('class.assign.opensHint')}</FieldDescription>
      </Field>
      <FieldSet>
        <FieldLegend>{t('class.assign.dueAt')}</FieldLegend>
        <ToggleGroup aria-label={t('class.assign.dueAt')} value={[form.dueDay ?? NO_DUE]} onValueChange={(value: string[]) => one(value) !== undefined && onFormChange({ ...form, dueDay: one(value) === NO_DUE ? null : (one(value) ?? null) })} className="flex-wrap">
          <ToggleGroupItem value={NO_DUE}>{t('class.assign.noDue')}</ToggleGroupItem>
          {days.map((day) => (
            <ToggleGroupItem key={day} value={day}>
              {formatDate(`${day}T12:00:00`, { weekday: 'short', day: 'numeric', month: 'numeric' })}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {form.dueDay === null ? null : (
          <ToggleGroup aria-label={t('class.assign.dueTime')} value={[form.dueTime]} onValueChange={(value: string[]) => one(value) !== undefined && onFormChange({ ...form, dueTime: one(value) ?? form.dueTime })} className="flex-wrap">
            {times.map((time) => (
              <ToggleGroupItem key={time} value={time}>
                {time}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </FieldSet>
      {form.mode === 'mock' ? null : (
        <FieldSet>
          <FieldLegend>{t('class.assign.attempts')}</FieldLegend>
          <ToggleGroup
            aria-label={t('class.assign.attempts')}
            value={[form.maxAttempts === null ? UNLIMITED : String(form.maxAttempts)]}
            onValueChange={(value: string[]) => one(value) !== undefined && onFormChange({ ...form, maxAttempts: one(value) === UNLIMITED ? null : Number(one(value)) })}
            className="flex-wrap"
          >
            <ToggleGroupItem value={UNLIMITED}>{t('class.assign.unlimited')}</ToggleGroupItem>
            {attemptChoices.map((count) => (
              <ToggleGroupItem key={count} value={String(count)}>
                {t('class.assign.attemptsOption', { count })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <FieldDescription>{t('class.assign.attemptsPractice')}</FieldDescription>
        </FieldSet>
      )}
    </div>
  )
}

export function AssignExamSheet(props: AssignExamSheetProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const { open, onOpenChange, step, onStepChange, versionId, members, targets, error, pending, onGive } = props
  const count = targets === null ? members.length : targets.size
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={desktop ? 'right' : 'bottom'} closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('class.assign.open')}</SheetTitle>
          <SheetDescription>
            {t('class.assign.stepOf', { step })} · {t(step === 1 ? 'class.assign.stepExam' : 'class.assign.stepSettings')}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="gap-5">{step === 1 ? <ExamStep {...props} /> : <SettingsStep {...props} />}</SheetBody>
        <SheetFooter className="flex-col gap-3">
          {error === null ? null : <FieldError>{error}</FieldError>}
          <ActionGroup className="w-full sm:justify-end">
            {step === 2 ? (
              <Button variant="outline" size="lg" onClick={() => onStepChange(1)}>
                <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                {t('class.assign.back')}
              </Button>
            ) : null}
            {step === 1 ? (
              <Button size="lg" className="ml-auto max-md:flex-1" disabled={versionId === null} onClick={() => onStepChange(2)}>
                {t('class.assign.next')}
              </Button>
            ) : (
              <Button size="lg" className="ml-auto max-md:flex-1" disabled={pending || count === 0} onClick={onGive}>
                {pending ? <Spinner data-icon="inline-start" /> : null}
                {t('class.assign.give', { count })}
              </Button>
            )}
          </ActionGroup>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
