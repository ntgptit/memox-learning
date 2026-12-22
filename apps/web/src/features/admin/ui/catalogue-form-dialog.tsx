import { useId, type FormEvent, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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

export function CatalogueFormDialog({ title, description, pending, onClose, onSubmit, children }: { title: string; description: string; pending: boolean; onClose: () => void; onSubmit: () => void; children: ReactNode }) {
  const t = useT()
  const formId = useId()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <ResponsiveOverlay open onOpenChange={(open) => !open && !pending && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('admin.catalogue.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{title}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{description}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={formId} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>{children}</FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('admin.catalogue.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={formId} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.catalogue.save')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

export interface CatalogueTextFieldProps {
  id: string
  label: string
  value: string
  problem: string | null
  disabled: boolean
  maxLength: number
  onChange: (value: string) => void
  lang?: string
  dir?: 'ltr' | 'rtl'
  inputMode?: 'text' | 'decimal'
}

export function CatalogueTextField({ id, label, value, problem, disabled, maxLength, onChange, lang, dir, inputMode }: CatalogueTextFieldProps) {
  return (
    <Field data-invalid={problem !== null || undefined} data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} size="compact" autoComplete="off" maxLength={maxLength} value={value} disabled={disabled} lang={lang} dir={dir} inputMode={inputMode} aria-invalid={problem !== null || undefined} onChange={(event) => onChange(event.target.value)} />
      {problem === null ? null : <FieldError>{problem}</FieldError>}
    </Field>
  )
}

export function CatalogueChoiceField<T extends string>({ id, label, value, items, onChange, disabled, problem = null }: { id: string; label: string; value: T; items: readonly { value: T; label: string }[]; onChange: (value: T) => void; disabled: boolean; problem?: string | null }) {
  return (
    <Field data-invalid={problem !== null || undefined} data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value} onValueChange={(next: T | null) => next !== null && onChange(next)} disabled={disabled}>
        <SelectTrigger id={id} size="sm" className="w-full" aria-invalid={problem !== null || undefined}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {problem === null ? null : <FieldError>{problem}</FieldError>}
    </Field>
  )
}

export function CatalogueActiveField({ id, checked, disabled, onChange }: { id: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  const t = useT()
  return (
    <Field orientation="horizontal" data-disabled={disabled || undefined}>
      <Switch id={id} checked={checked} onCheckedChange={(next: boolean) => onChange(next)} disabled={disabled} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <FieldLabel htmlFor={id}>{t('admin.catalogue.field.active')}</FieldLabel>
        <FieldDescription>{t('admin.catalogue.field.activeHint')}</FieldDescription>
      </div>
    </Field>
  )
}
