import { useId, type FormEvent } from 'react'
import { useIntl } from 'react-intl'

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

import { COIN_PLAN_CODE_MAX, COIN_PLAN_DAYS_MAX, COIN_PLAN_NAME_MAX, COIN_PLAN_PRICE_MAX, type CoinPlanDraft, type CoinPlanProblem } from '../domain/coin-plan-draft'

export interface CoinPlanDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: CoinPlanDraft
  onDraftChange: (draft: CoinPlanDraft) => void
  problems: readonly CoinPlanProblem[]
  pending: boolean
  onSubmit: () => void
}

type TextField = 'code' | 'name' | 'price' | 'durationDays' | 'sortOrder'

export function CoinPlanDialog({ open, onOpenChange, draft, onDraftChange, problems, pending, onSubmit }: CoinPlanDialogProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const ids = { form: useId(), code: useId(), name: useId(), price: useId(), durationDays: useId(), sortOrder: useId(), sale: useId() }
  const editing = draft.id !== null
  const set = (field: TextField, value: string) => onDraftChange({ ...draft, [field]: value })
  const has = (problem: CoinPlanProblem) => problems.includes(problem)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  const field = (name: TextField, label: string, problem: CoinPlanProblem | null, error: string, hint: string | null, input: { inputMode?: 'numeric' | 'text'; disabled?: boolean }) => (
    <Field data-invalid={(problem !== null && has(problem)) || undefined} data-disabled={pending || input.disabled || undefined}>
      <FieldLabel htmlFor={ids[name]}>{label}</FieldLabel>
      <Input
        id={ids[name]}
        size="compact"
        autoComplete="off"
        inputMode={input.inputMode ?? 'text'}
        value={draft[name]}
        onChange={(event) => set(name, event.target.value)}
        disabled={pending || input.disabled}
        aria-invalid={(problem !== null && has(problem)) || undefined}
      />
      {problem !== null && has(problem) ? <FieldError>{error}</FieldError> : hint === null ? null : <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
  return (
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(editing ? 'admin.premium.editTitle' : 'admin.premium.createTitle')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t(editing ? 'admin.premium.editBody' : 'admin.premium.createBody')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
              {field('code', t('admin.premium.code'), 'code_invalid', t('admin.premium.problem.code_invalid', { max: COIN_PLAN_CODE_MAX }), t('admin.premium.codeHint'), { disabled: editing })}
              {field('name', t('admin.premium.name'), 'name_invalid', t('admin.premium.problem.name_invalid', { max: COIN_PLAN_NAME_MAX }), t('admin.premium.nameHint'), {})}
              <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                {field('price', t('admin.premium.price'), 'price_invalid', t('admin.premium.problem.price_invalid', { max: formatNumber(COIN_PLAN_PRICE_MAX) }), null, { inputMode: 'numeric' })}
                {field('durationDays', t('admin.premium.duration'), 'duration_invalid', t('admin.premium.problem.duration_invalid', { max: formatNumber(COIN_PLAN_DAYS_MAX) }), t('admin.premium.durationHint'), { inputMode: 'numeric' })}
              </div>
              {field('sortOrder', t('admin.premium.sortOrder'), 'sort_invalid', t('admin.premium.problem.sort_invalid'), null, { inputMode: 'numeric' })}
              <Field orientation="horizontal" data-disabled={pending || undefined}>
                <Switch id={ids.sale} checked={draft.isActive} onCheckedChange={(checked: boolean) => onDraftChange({ ...draft, isActive: checked })} disabled={pending} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <FieldLabel htmlFor={ids.sale}>{t('admin.premium.sale')}</FieldLabel>
                  <FieldDescription>{t('admin.premium.saleHint')}</FieldDescription>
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
              {t(editing ? 'admin.premium.save' : 'admin.premium.create')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
