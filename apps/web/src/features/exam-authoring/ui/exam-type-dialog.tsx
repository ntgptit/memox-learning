import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
  const ids = { form: useId(), code: useId(), name: useId(), sortOrder: useId(), active: useId() }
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
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(editing ? 'admin.exams.catalogue.type.editTitle' : 'admin.exams.catalogue.type.createTitle')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{editing ? t('admin.exams.catalogue.type.editBody', { code: draft.storedCode ?? draft.code }) : t('admin.exams.catalogue.type.createBody')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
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
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={ids.form} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t(editing ? 'admin.exams.catalogue.save' : 'admin.exams.catalogue.create')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
