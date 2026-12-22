import { useId } from 'react'
import { Controller, type Control } from 'react-hook-form'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import type { ChangePasswordValues } from '@/features/auth'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

const FIELDS: readonly { name: keyof ChangePasswordValues; label: 'account.password.current' | 'account.password.new' | 'account.password.confirm'; autoComplete: string }[] = [
  { name: 'currentPassword', label: 'account.password.current', autoComplete: 'current-password' },
  { name: 'password', label: 'account.password.new', autoComplete: 'new-password' },
  { name: 'confirmPassword', label: 'account.password.confirm', autoComplete: 'new-password' },
]

export interface ChangePasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  control: Control<ChangePasswordValues>
  submit: () => void
  pending: boolean
  errorText: string | null
  fieldError: (name: keyof ChangePasswordValues) => string | undefined
}

export function ChangePasswordDialog({ open, onOpenChange, control, submit, pending, errorText, fieldError }: ChangePasswordDialogProps) {
  const t = useT()
  const formId = useId()
  return (
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('account.password.title')}</ResponsiveOverlayTitle>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
            className="flex flex-col gap-6"
          >
            <FieldGroup>
              {FIELDS.map((item) => {
                const error = fieldError(item.name)
                const id = `change-password-${item.name}`
                return (
                  <Controller
                    key={item.name}
                    control={control}
                    name={item.name}
                    render={({ field }) => (
                      <Field data-invalid={error === undefined ? undefined : true}>
                        <FieldLabel htmlFor={id}>{t(item.label)}</FieldLabel>
                        <Input id={id} type="password" autoComplete={item.autoComplete} required aria-invalid={error === undefined ? undefined : true} {...field} />
                        {error === undefined ? null : <FieldError>{error}</FieldError>}
                      </Field>
                    )}
                  />
                )
              })}
            </FieldGroup>
            {errorText === null ? null : (
              <Alert variant="destructive">
                <AlertTitle>{errorText}</AlertTitle>
              </Alert>
            )}
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('account.password.cancel')}
            </Button>
            <Button type="submit" form={formId} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t(pending ? 'account.password.submitting' : 'account.password.submit')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
