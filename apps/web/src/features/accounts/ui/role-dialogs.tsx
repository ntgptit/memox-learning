import { useId, type FormEvent } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import { UserPicker, type UserPickerProps } from './user-picker'

export interface GrantRoleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  picker: Omit<UserPickerProps, 'id' | 'invalid' | 'disabled' | 'describedBy'>
  userError: string | null
  roles: readonly { value: string; label: string }[]
  role: string
  onRoleChange: (role: string) => void
  formError: string | null
  pending: boolean
  onSubmit: () => void
}

export function GrantRoleDialog({ open, onOpenChange, picker, userError, roles, role, onRoleChange, formError, pending, onSubmit }: GrantRoleDialogProps) {
  const t = useT()
  const userId = useId()
  const userHintId = useId()
  const roleId = useId()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.roles.grantTitle')}</DialogTitle>
          <DialogDescription>{t('admin.roles.grantBody')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={userError === null ? undefined : true} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={userId}>{t('admin.roles.userField')}</FieldLabel>
                <UserPicker {...picker} id={userId} invalid={userError !== null} disabled={pending} describedBy={userHintId} />
                {userError === null ? <FieldDescription id={userHintId}>{t('admin.roles.userHint')}</FieldDescription> : <FieldError id={userHintId}>{userError}</FieldError>}
              </Field>
              <Field data-disabled={pending || undefined}>
                <FieldLabel htmlFor={roleId}>{t('admin.roles.choose')}</FieldLabel>
                <Select items={roles} value={role} onValueChange={(value: string | null) => value !== null && onRoleChange(value)} disabled={pending}>
                  <SelectTrigger id={roleId} size="sm" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {roles.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              {formError === null ? null : (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending || roles.length === 0}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.roles.grantConfirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function RevokeRoleDialog({ open, onOpenChange, name, role, pending, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; name: string; role: string; pending: boolean; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.roles.revokeTitle', { role })}
      description={t('admin.roles.revokeBody', { name, role })}
      confirmLabel={t('admin.roles.revoke')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}

export function DeleteRoleDialog({ open, onOpenChange, role, holders, pending, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; role: string; holders: number; pending: boolean; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.roles.deleteTitle', { role })}
      description={t('admin.roles.deleteBody', { count: holders })}
      confirmLabel={t('admin.roles.delete')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
