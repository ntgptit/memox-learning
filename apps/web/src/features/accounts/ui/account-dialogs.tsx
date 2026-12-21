import { useEffect, useId, useRef } from 'react'

import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

interface ReasonFieldProps {
  reason: string
  onReasonChange: (reason: string) => void
  reasonError: boolean
  pending: boolean
}

function ReasonField({ reason, onReasonChange, reasonError, pending }: ReasonFieldProps) {
  const t = useT()
  const id = useId()
  const hint = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (reasonError) field.current?.focus()
  }, [reasonError])
  return (
    <Field data-invalid={reasonError || undefined} data-disabled={pending || undefined}>
      <FieldLabel htmlFor={id}>{t('admin.users.reason')}</FieldLabel>
      <Textarea
        ref={field}
        id={id}
        rows={2}
        required
        value={reason}
        onChange={(event) => onReasonChange(event.target.value)}
        disabled={pending}
        aria-invalid={reasonError || undefined}
        aria-describedby={hint}
      />
      {reasonError ? <FieldError id={hint}>{t('admin.users.reasonMissing')}</FieldError> : <FieldDescription id={hint}>{t('admin.users.reasonHint')}</FieldDescription>}
    </Field>
  )
}

export interface DeactivateDialogProps extends ReasonFieldProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function DeactivateDialog({ open, onOpenChange, onConfirm, ...field }: DeactivateDialogProps) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.users.deactivate.title')}
      description={t('admin.users.deactivate.body')}
      confirmLabel={t('admin.users.deactivate.confirm')}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
      destructive
      pending={field.pending}
    >
      <ReasonField {...field} />
    </ConfirmDialog>
  )
}

export interface DeleteDialogProps extends ReasonFieldProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  email: string
  typed: string
  onTypedChange: (typed: string) => void
  onConfirm: () => void
}

export function DeleteDialog({ open, onOpenChange, email, typed, onTypedChange, onConfirm, ...field }: DeleteDialogProps) {
  const t = useT()
  const id = useId()
  const matches = typed.trim().toLowerCase() === email.toLowerCase()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.users.delete.title')}
      description={t('admin.users.delete.body')}
      confirmLabel={t('admin.users.delete.confirm')}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
      destructive
      pending={field.pending}
      confirmDisabled={!matches}
    >
      <FieldGroup>
        <Field data-disabled={field.pending || undefined}>
          <FieldLabel htmlFor={id}>{t('admin.users.delete.typeEmail', { email })}</FieldLabel>
          <Input id={id} size="compact" type="email" autoComplete="off" spellCheck={false} value={typed} onChange={(event) => onTypedChange(event.target.value)} disabled={field.pending} />
        </Field>
        <ReasonField {...field} />
      </FieldGroup>
    </ConfirmDialog>
  )
}

export interface AdminRoleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  grant: boolean
  email: string
  pending: boolean
  onConfirm: () => void
}

export function AdminRoleDialog({ open, onOpenChange, grant, email, pending, onConfirm }: AdminRoleDialogProps) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(grant ? 'admin.users.grantAdminTitle' : 'admin.users.revokeAdminTitle')}
      description={t(grant ? 'admin.users.grantAdminBody' : 'admin.users.revokeAdminBody', { email })}
      confirmLabel={t(grant ? 'admin.users.grantAdminConfirm' : 'admin.users.revokeAdminConfirm')}
      cancelLabel={t('common.cancel')}
      destructive={!grant}
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}

export interface ResetPasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  email: string
  pending: boolean
  onConfirm: () => void
}

export function ResetPasswordDialog({ open, onOpenChange, email, pending, onConfirm }: ResetPasswordDialogProps) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.users.resetPassword.title')}
      description={t('admin.users.resetPassword.body', { email })}
      confirmLabel={t('admin.users.resetPassword.confirm')}
      cancelLabel={t('common.cancel')}
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
