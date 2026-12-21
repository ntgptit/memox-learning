import { ImageUpIcon, Trash2Icon } from 'lucide-react'
import { Controller, type Control } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import type { ProfileDraft } from '@/shared/lib/learning-goal'
import { FileField, ProfileHeader } from '@/shared/ui'

export interface ProfileDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  control: Control<ProfileDraft>
  submit: () => void
  pending: boolean
  nameInvalid: boolean
  languages: readonly { value: string; label: string }[]
  goals: readonly { value: string; label: string }[]
  picture: { url: string | null; initial: string; name: string; busy: boolean; problem: string | null; onChoose: (file: File) => void; onRemove: () => void }
}

export function ProfileDialog({ open, onOpenChange, control, submit, pending, nameInvalid, languages, goals, picture }: ProfileDialogProps) {
  const t = useT()
  const noneLanguage = [{ value: '', label: t('admin.users.profile.noLanguage') }, ...languages]
  const noneGoal = [{ value: '', label: t('admin.users.profile.noLanguage') }, ...goals]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('account.profile.title')}</DialogTitle>
          <DialogDescription>{t('account.profile.body')}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="flex min-h-0 flex-col gap-6"
        >
          <DialogBody>
            <div className="flex flex-col gap-3">
              <ProfileHeader as="h2" name={picture.name} email={null} initial={picture.initial} pictureUrl={picture.url} />
              <div className="flex flex-wrap gap-2">
                <FileField
                  accept="image/png,image/jpeg,image/webp"
                  size="sm"
                  name="hidden"
                  label={t('account.avatar.choose')}
                  icon={<ImageUpIcon data-icon="inline-start" aria-hidden="true" />}
                  busy={picture.busy}
                  disabled={picture.busy}
                  onFiles={([file]) => file !== undefined && picture.onChoose(file)}
                />
                {picture.url === null ? null : (
                  <Button type="button" variant="ghost" size="sm" disabled={picture.busy} onClick={picture.onRemove}>
                    <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                    {t('account.avatar.remove')}
                  </Button>
                )}
              </div>
              <p className={picture.problem === null ? 'type-meta text-muted-foreground' : 'type-meta text-destructive'} role={picture.problem === null ? undefined : 'alert'}>
                {picture.problem ?? t('account.avatar.hint')}
              </p>
            </div>
            <FieldGroup>
              <Controller
                control={control}
                name="displayName"
                render={({ field }) => (
                  <Field data-invalid={nameInvalid ? true : undefined}>
                    <FieldLabel htmlFor="profile-name">{t('admin.users.profile.name')}</FieldLabel>
                    <Input id="profile-name" autoComplete="nickname" aria-invalid={nameInvalid ? true : undefined} {...field} />
                    {nameInvalid ? <FieldError>{t('admin.users.profile.nameHint')}</FieldError> : <FieldDescription>{t('admin.users.profile.nameHint')}</FieldDescription>}
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="nativeLanguageId"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="profile-language">{t('admin.users.profile.language')}</FieldLabel>
                    <Select items={noneLanguage} value={field.value} onValueChange={(value) => field.onChange(value ?? '')}>
                      <SelectTrigger id="profile-language" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {noneLanguage.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="learningGoal"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="profile-goal">{t('admin.users.profile.goal')}</FieldLabel>
                    <Select items={noneGoal} value={field.value} onValueChange={(value) => field.onChange(value ?? '')}>
                      <SelectTrigger id="profile-goal" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {noneGoal.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('account.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
