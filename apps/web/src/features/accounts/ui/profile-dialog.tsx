import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { LEARNING_GOALS, MAX_DISPLAY_NAME } from '@/shared/lib/learning-goal'

export interface ProfileDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  name: string
  onNameChange: (name: string) => void
  nameError: boolean
  goal: string
  onGoalChange: (goal: string) => void
  pending: boolean
  onSubmit: () => void
}

export function ProfileDialog({ open, onOpenChange, name, onNameChange, nameError, goal, onGoalChange, pending, onSubmit }: ProfileDialogProps) {
  const t = useT()
  const nameId = useId()
  const goalId = useId()
  const goals = [{ value: '', label: t('admin.users.profile.noLanguage') }, ...LEARNING_GOALS.map((code) => ({ value: code, label: t(`profile.goal.${code}`) }))]
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.users.profile.dialogTitle')}</DialogTitle>
          <DialogDescription>{t('admin.users.profile.dialogBody')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={nameError || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={nameId}>{t('admin.users.profile.name')}</FieldLabel>
                <Input
                  id={nameId}
                  size="compact"
                  autoComplete="off"
                  maxLength={MAX_DISPLAY_NAME + 20}
                  required
                  value={name}
                  onChange={(event) => onNameChange(event.target.value)}
                  disabled={pending}
                  aria-invalid={nameError || undefined}
                />
                {nameError ? <FieldError>{t('admin.users.profile.nameHint')}</FieldError> : <FieldDescription>{t('admin.users.profile.nameHint')}</FieldDescription>}
              </Field>
              <Field data-disabled={pending || undefined}>
                <FieldLabel htmlFor={goalId}>{t('admin.users.profile.goal')}</FieldLabel>
                <Select items={goals} value={goal} onValueChange={(value: string | null) => onGoalChange(value ?? '')} disabled={pending}>
                  <SelectTrigger id={goalId} size="sm" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {goals.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.users.profile.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
