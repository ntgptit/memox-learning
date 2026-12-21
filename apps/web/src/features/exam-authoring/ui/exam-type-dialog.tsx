import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/shared/hooks/use-t'

import { EXAM_TYPE_CODE_MAX, EXAM_TYPE_NAME_MAX, type ExamTypeDraft, type ExamTypeProblem } from '../domain/exam-catalogue'

export interface ExamTypeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: ExamTypeDraft
  onDraftChange: (draft: ExamTypeDraft) => void
  problems: readonly ExamTypeProblem[]
  pending: boolean
  onSubmit: () => void
}

type TextField = 'code' | 'name' | 'sortOrder'

export function ExamTypeDialog({ open, onOpenChange, draft, onDraftChange, problems, pending, onSubmit }: ExamTypeDialogProps) {
  const t = useT()
  const ids = { code: useId(), name: useId(), sortOrder: useId(), active: useId() }
  const editing = draft.id !== null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  const field = (name: TextField, label: string, problem: ExamTypeProblem, error: string, hint: string | null, input: { inputMode?: 'numeric' | 'text' }) => {
    const invalid = problems.includes(problem)
    return (
      <Field data-invalid={invalid || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids[name]}>{label}</FieldLabel>
        <Input
          id={ids[name]}
          size="compact"
          autoComplete="off"
          inputMode={input.inputMode ?? 'text'}
          value={draft[name]}
          onChange={(event) => onDraftChange({ ...draft, [name]: event.target.value })}
          disabled={pending}
          aria-invalid={invalid || undefined}
        />
        {invalid ? <FieldError>{error}</FieldError> : hint === null ? null : <FieldDescription>{hint}</FieldDescription>}
      </Field>
    )
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t(editing ? 'admin.exams.catalogue.type.editTitle' : 'admin.exams.catalogue.type.createTitle')}</DialogTitle>
          <DialogDescription>{editing ? t('admin.exams.catalogue.type.editBody', { code: draft.storedCode ?? draft.code }) : t('admin.exams.catalogue.type.createBody')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
          <FieldGroup>
            {editing ? null : field('code', t('admin.exams.catalogue.type.code'), 'code_invalid', t('admin.exams.catalogue.problem.code_invalid', { max: EXAM_TYPE_CODE_MAX }), t('admin.exams.catalogue.type.codeHint', { max: EXAM_TYPE_CODE_MAX }), {})}
            {field('name', t('admin.exams.catalogue.type.name'), 'name_invalid', t('admin.exams.catalogue.problem.name_invalid', { max: EXAM_TYPE_NAME_MAX }), null, {})}
            {field('sortOrder', t('admin.exams.catalogue.type.sortOrder'), 'sort_invalid', t('admin.exams.catalogue.problem.sort_invalid'), null, { inputMode: 'numeric' })}
            <Field orientation="horizontal" data-disabled={pending || undefined}>
              <Switch id={ids.active} checked={draft.active} onCheckedChange={(checked: boolean) => onDraftChange({ ...draft, active: checked })} disabled={pending} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <FieldLabel htmlFor={ids.active}>{t('admin.exams.catalogue.active')}</FieldLabel>
                <FieldDescription>{t('admin.exams.catalogue.activeHint')}</FieldDescription>
              </div>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t(editing ? 'admin.exams.catalogue.save' : 'admin.exams.catalogue.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
