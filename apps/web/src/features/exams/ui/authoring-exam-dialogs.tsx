import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { parseAnswerKey, previewAnswerKey, type ExamAuthoring, type ExamInfo } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { circledNumber } from '@/shared/lib/option-columns'

import { AuthoringActions, AuthoringBody, AuthoringDialog } from './authoring-dialog'

const CODE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const KIND_LABEL = { test: 'admin.exams.kind.test', practice: 'admin.exams.kind.practice' } as const
const KIND_HINT = { test: 'admin.exams.kind.testHint', practice: 'admin.exams.kind.practiceHint' } as const

export interface InfoDialogProps {
  open: boolean
  exam: ExamAuthoring['exam']
  busy: boolean
  onClose: () => void
  onSave: (info: ExamInfo) => void
}

function InfoForm({ exam, busy, onClose, onSave }: Omit<InfoDialogProps, 'open'>) {
  const t = useT()
  const [title, setTitle] = useState(exam.title)
  const [code, setCode] = useState(exam.code)
  const [kind, setKind] = useState(exam.kind)
  const codeValid = CODE.test(code.trim().toLowerCase()) && code.trim().length <= 40
  const valid = title.trim() !== '' && codeValid
  return (
    <>
      <AuthoringBody>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="exam-info-title">{t('admin.exams.exam.titleLabel')}</FieldLabel>
            <Input id="exam-info-title" value={title} onChange={(event) => setTitle(event.target.value)} disabled={busy} required />
          </Field>
          <Field data-invalid={codeValid ? undefined : ''}>
            <FieldLabel htmlFor="exam-info-code">{t('admin.exams.exam.code')}</FieldLabel>
            <Input id="exam-info-code" value={code} onChange={(event) => setCode(event.target.value)} aria-invalid={!codeValid || undefined} disabled={busy} autoComplete="off" />
            {codeValid ? <FieldDescription className="text-balance">{t('admin.exams.exam.codeHint')}</FieldDescription> : <FieldError>{t('admin.exams.exam.codeInvalid')}</FieldError>}
          </Field>
          <FieldSet data-disabled={exam.kindLocked ? '' : undefined} className="min-w-0">
            <FieldLegend>{t('admin.exams.kind.label')}</FieldLegend>
            {exam.kindLocked ? <FieldDescription>{t('admin.exams.kind.locked')}</FieldDescription> : null}
            <RadioGroup aria-label={t('admin.exams.kind.label')} value={kind} onValueChange={(value: string) => setKind(value as typeof kind)} disabled={busy || exam.kindLocked} className="sm:grid-cols-2">
              {(['test', 'practice'] as const).map((option) => (
                <RadioGroupItem key={option} value={option} variant="choice">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="type-item">{t(KIND_LABEL[option])}</span>
                    <span className="type-meta text-muted-foreground">{t(KIND_HINT[option])}</span>
                  </span>
                </RadioGroupItem>
              ))}
            </RadioGroup>
          </FieldSet>
        </FieldGroup>
      </AuthoringBody>
      <AuthoringActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => onSave({ title, code, audioMode: exam.audioMode, kind: exam.kindLocked ? exam.kind : kind })} disabled={busy || !valid}>
          {busy ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.exams.exam.save')}
        </Button>
      </AuthoringActions>
    </>
  )
}

export function InfoDialog({ open, ...props }: InfoDialogProps) {
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !props.busy && props.onClose()}>
      <AuthoringDialog title={t('admin.exams.exam.titleLabel')} description={t('admin.exams.author.info.body')}>{open ? <InfoForm {...props} /> : null}</AuthoringDialog>
    </Dialog>
  )
}

export interface AnswerKeyDialogProps {
  open: boolean
  authoring: ExamAuthoring
  busy: boolean
  onClose: () => void
  onApply: (answers: readonly { number: number; correct: number }[]) => void
}

function AnswerKeyForm({ authoring, busy, onApply }: Omit<AnswerKeyDialogProps, 'open' | 'onClose'>) {
  const t = useT()
  const [text, setText] = useState('')
  const parsed = parseAnswerKey(text)
  const preview = previewAnswerKey(parsed.entries, authoring)
  const hasQuestions = authoring.groups.some((group) => group.questions.length > 0)
  const list = (numbers: readonly number[]) => numbers.join(', ')
  return (
    <>
      <AuthoringBody>
        {!hasQuestions ? (
          <p className="type-body text-muted-foreground">{t('admin.exams.answerKey.nothing')}</p>
        ) : (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="answer-key-text">{t('admin.exams.answerKey.text')}</FieldLabel>
              <Textarea id="answer-key-text" rows={5} value={text} onChange={(event) => setText(event.target.value)} disabled={busy} />
              <FieldDescription>{t('admin.exams.answerKey.textHint')}</FieldDescription>
            </Field>
            <section aria-label={t('admin.exams.answerKey.preview')} className="flex min-w-0 max-w-prose flex-col gap-2 rounded-2xl border border-border bg-surface-tint p-4 break-words type-meta text-muted-foreground">
              {preview.changes.length === 0 ? <p>{t('admin.exams.answerKey.nothing')}</p> : <p className="type-label text-foreground">{t('admin.exams.answerKey.changes', { count: preview.changes.length })}</p>}
              {preview.changes.length === 0 ? null : (
                <ul className="grid grid-cols-2 gap-2 text-foreground sm:grid-cols-3">
                  {preview.changes.map((change) => (
                    <li key={change.number} className="tabular-nums">
                      {change.from === null
                        ? t('admin.exams.answerKey.set', { number: change.number, to: circledNumber(change.to) })
                        : t('admin.exams.answerKey.change', { number: change.number, from: circledNumber(change.from), to: circledNumber(change.to) })}
                    </li>
                  ))}
                </ul>
              )}
              {preview.unchanged > 0 ? <p>{t('admin.exams.answerKey.unchanged', { count: preview.unchanged })}</p> : null}
              {preview.unknown.length > 0 ? <p>{t('admin.exams.answerKey.unknown', { numbers: list(preview.unknown) })}</p> : null}
              {preview.outOfRange.map((entry) => (
                <p key={entry.number}>{t('admin.exams.answerKey.outOfRange', { number: entry.number, correct: entry.correct, options: entry.options })}</p>
              ))}
              {preview.fill.length > 0 ? <p>{t('admin.exams.answerKey.fill', { numbers: list(preview.fill) })}</p> : null}
              {parsed.unread.length > 0 ? <p>{t('admin.exams.answerKey.unread', { pieces: parsed.unread.join(' ') })}</p> : null}
              {parsed.repeated.length > 0 ? <p>{t('admin.exams.answerKey.repeated', { numbers: list(parsed.repeated) })}</p> : null}
            </section>
            {preview.stillMissing.length > 0 ? (
              <Alert>
                <AlertDescription>{t('admin.exams.answerKey.stillMissing', { numbers: list(preview.stillMissing) })}</AlertDescription>
              </Alert>
            ) : null}
          </FieldGroup>
        )}
      </AuthoringBody>
      <AuthoringActions>
        <DialogClose render={<Button variant="outline" disabled={busy} />}>{t('common.cancel')}</DialogClose>
        <Button onClick={() => onApply(preview.changes.map((change) => ({ number: change.number, correct: change.to })))} disabled={busy || preview.changes.length === 0}>
          {busy ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.exams.answerKey.apply', { count: preview.changes.length })}
        </Button>
      </AuthoringActions>
    </>
  )
}

export function AnswerKeyDialog({ open, ...props }: AnswerKeyDialogProps) {
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !props.busy && props.onClose()}>
      <AuthoringDialog title={t('admin.exams.answerKey.title')} description={t('admin.exams.answerKey.body')}>
        {open ? <AnswerKeyForm authoring={props.authoring} busy={props.busy} onApply={props.onApply} /> : null}
      </AuthoringDialog>
    </Dialog>
  )
}
