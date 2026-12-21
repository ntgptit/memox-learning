import { useId, type FormEvent } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

export interface InviteUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  email: string
  onEmailChange: (email: string) => void
  emailError: string | null
  formError: string | null
  pending: boolean
  onSubmit: () => void
}

export function InviteUserDialog({ open, onOpenChange, email, onEmailChange, emailError, formError, pending, onSubmit }: InviteUserDialogProps) {
  const t = useT()
  const emailId = useId()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.users.invite.title')}</DialogTitle>
          <DialogDescription>{t('admin.users.invite.body')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-6">
          <FieldGroup>
            <Field data-invalid={emailError === null ? undefined : true} data-disabled={pending || undefined}>
              <FieldLabel htmlFor={emailId}>{t('admin.users.email')}</FieldLabel>
              <Input
                id={emailId}
                type="email"
                size="compact"
                autoComplete="off"
                inputMode="email"
                required
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                disabled={pending}
                aria-invalid={emailError === null ? undefined : true}
              />
              {emailError === null ? <FieldDescription>{t('admin.users.invite.hint')}</FieldDescription> : <FieldError>{emailError}</FieldError>}
            </Field>
            {formError === null ? null : (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.users.invite.send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
