import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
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

import { EXAM_FORMAT_CODE_MAX, EXAM_FORMAT_NAME_MAX, EXAM_LEVEL_CODE_MAX, EXAM_LEVEL_NAME_MAX, formatCodeOf, type ExamDelivery, type ExamFormatDraft, type ExamFormatProblem, type ExamType } from '../domain/exam-catalogue'

export interface ExamFormatDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: ExamFormatDraft
  onDraftChange: (draft: ExamFormatDraft) => void
  types: readonly ExamType[]
  problems: readonly ExamFormatProblem[]
  pending: boolean
  onSubmit: () => void
}

type TextField = 'levelCode' | 'levelName' | 'name'

export function ExamFormatDialog({ open, onOpenChange, draft, onDraftChange, types, problems, pending, onSubmit }: ExamFormatDialogProps) {
  const t = useT()
  const ids = { form: useId(), levelCode: useId(), levelName: useId(), delivery: useId(), name: useId(), active: useId() }
  const editing = draft.stored !== null
  const type = types.find((one) => one.id === draft.typeId)
  const code = formatCodeOf(type?.code ?? '', draft.levelCode.trim())
  const deliveryName = t(draft.delivery === 'pbt' ? 'admin.exams.catalogue.delivery.pbt' : 'admin.exams.catalogue.delivery.ibt')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  const has = (wrong: readonly ExamFormatProblem[]) => wrong.some((problem) => problems.includes(problem))
  const field = (name: TextField, label: string, wrong: readonly ExamFormatProblem[], error: string, hint: string | null) => (
    <Field data-invalid={has(wrong) || undefined} data-disabled={pending || undefined}>
      <FieldLabel htmlFor={ids[name]}>{label}</FieldLabel>
      <Input id={ids[name]} size="compact" autoComplete="off" value={draft[name]} onChange={(event) => onDraftChange({ ...draft, [name]: event.target.value })} disabled={pending} aria-invalid={has(wrong) || undefined} />
      {has(wrong) ? <FieldError>{error}</FieldError> : hint === null ? null : <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
  const levelCodeError = problems.includes('level_pair')
    ? t('admin.exams.catalogue.problem.level_pair')
    : problems.includes('code_too_long')
      ? t('admin.exams.catalogue.problem.code_too_long', { max: EXAM_FORMAT_CODE_MAX })
      : t('admin.exams.catalogue.problem.level_code_invalid', { max: EXAM_LEVEL_CODE_MAX })
  const levelName = field('levelName', t('admin.exams.catalogue.format.levelName'), ['level_name_invalid'], t('admin.exams.catalogue.problem.level_name_invalid', { max: EXAM_LEVEL_NAME_MAX }), null)
  return (
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(editing ? 'admin.exams.catalogue.format.editTitle' : 'admin.exams.catalogue.format.createTitle')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>
            {editing
              ? t('admin.exams.catalogue.format.editBody', { type: type?.name ?? '', level: draft.stored?.levelCode ?? t('admin.exams.catalogue.noLevel'), delivery: deliveryName, code })
              : t('admin.exams.catalogue.format.createBody', { type: type?.name ?? '' })}
          </ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
              {editing ? (
                draft.stored?.levelCode === null ? null : levelName
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                    {field('levelCode', t('admin.exams.catalogue.format.levelCode'), ['level_pair', 'level_code_invalid', 'code_too_long'], levelCodeError, t('admin.exams.catalogue.format.levelCodeHint', { max: EXAM_LEVEL_CODE_MAX, code }))}
                    {levelName}
                  </div>
                  <Field data-disabled={pending || undefined}>
                    <FieldLabel id={ids.delivery}>{t('admin.exams.catalogue.format.delivery')}</FieldLabel>
                    <ToggleGroup aria-labelledby={ids.delivery} value={[draft.delivery]} onValueChange={(value: string[]) => value[0] !== undefined && onDraftChange({ ...draft, delivery: value[0] as ExamDelivery })} disabled={pending}>
                      <ToggleGroupItem value="pbt">{t('admin.exams.catalogue.delivery.pbt')}</ToggleGroupItem>
                      <ToggleGroupItem value="ibt">{t('admin.exams.catalogue.delivery.ibt')}</ToggleGroupItem>
                    </ToggleGroup>
                  </Field>
                </>
              )}
              {field('name', t('admin.exams.catalogue.format.name'), ['name_invalid'], t('admin.exams.catalogue.problem.name_invalid', { max: EXAM_FORMAT_NAME_MAX }), null)}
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
