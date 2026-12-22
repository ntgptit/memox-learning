import { useId, type FormEvent } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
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

export interface OrgOwnerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'transfer'
  name: string
  onNameChange: (name: string) => void
  nameError: string | null
  email: string
  onEmailChange: (email: string) => void
  emailError: string | null
  formError: string | null
  pending: boolean
  onSubmit: () => void
}

export function OrgOwnerDialog({ open, onOpenChange, mode, name, onNameChange, nameError, email, onEmailChange, emailError, formError, pending, onSubmit }: OrgOwnerDialogProps) {
  const t = useT()
  const formId = useId()
  const nameId = useId()
  const emailId = useId()
  const create = mode === 'create'
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(create ? 'admin.orgs.create.title' : 'admin.orgs.transfer.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t(create ? 'admin.orgs.create.body' : 'admin.orgs.transfer.body')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-6">
            <FieldGroup>
              {create ? (
                <Field data-invalid={nameError === null ? undefined : true} data-disabled={pending || undefined}>
                  <FieldLabel htmlFor={nameId}>{t('admin.orgs.name')}</FieldLabel>
                  <Input id={nameId} size="compact" autoComplete="organization" required value={name} onChange={(event) => onNameChange(event.target.value)} disabled={pending} aria-invalid={nameError === null ? undefined : true} />
                  {nameError === null ? null : <FieldError>{nameError}</FieldError>}
                </Field>
              ) : null}
              <Field data-invalid={emailError === null ? undefined : true} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={emailId}>{t('admin.orgs.ownerEmail')}</FieldLabel>
                <Input
                  id={emailId}
                  type="email"
                  size="compact"
                  inputMode="email"
                  autoComplete="off"
                  required
                  value={email}
                  onChange={(event) => onEmailChange(event.target.value)}
                  disabled={pending}
                  aria-invalid={emailError === null ? undefined : true}
                />
                {emailError === null ? null : <FieldError>{emailError}</FieldError>}
              </Field>
              {formError === null ? null : (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={formId} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t(create ? 'admin.orgs.create.confirm' : 'admin.orgs.transfer.confirm')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
