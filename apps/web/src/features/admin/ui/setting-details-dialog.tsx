import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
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

import type { AppSetting } from '../data/settings-admin'
import { checkSettingDetails, SETTING_DESCRIPTION_MAX, settingDetailsDraftOf, type SettingDetailsInput, type SettingDetailsProblem } from '../domain/setting-details'

export interface SettingDetailsDialogProps {
  setting: AppSetting
  pending: boolean
  onSubmit: (input: SettingDetailsInput) => void
  onClose: () => void
}

export function SettingDetailsDialog({ setting, pending, onSubmit, onClose }: SettingDetailsDialogProps) {
  const t = useT()
  const ids = { form: useId(), description: useId(), defaultValue: useId() }
  const [draft, setDraft] = useState(() => settingDetailsDraftOf(setting))
  const [tried, setTried] = useState(false)
  const check = checkSettingDetails(setting.type, draft)
  const problems: readonly SettingDetailsProblem[] = tried && !check.ok ? check.problems : []
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (!check.ok) {
      const first = check.problems[0]
      if (first !== undefined) document.getElementById(ids[first])?.focus()
      return
    }
    onSubmit(check.input)
  }
  const invalidDefault = problems.includes('defaultValue')
  const booleanItems = [
    { value: 'true', label: t('admin.settings.on') },
    { value: 'false', label: t('admin.settings.off') },
  ]
  return (
    <ResponsiveOverlay open onOpenChange={(open) => !open && !pending && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('admin.catalogue.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('admin.settings.details.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('admin.settings.details.hint')}</ResponsiveOverlayDescription>
          <p className="break-words type-meta text-foreground">{setting.key}</p>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
              <Field data-invalid={problems.includes('description') || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.description}>{t('admin.settings.details.description')}</FieldLabel>
                <Textarea id={ids.description} value={draft.description} disabled={pending} aria-invalid={problems.includes('description') || undefined} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                {problems.includes('description') ? <FieldError>{t('admin.settings.details.descriptionTooLong')}</FieldError> : <FieldDescription>{`${draft.description.trim().length}/${SETTING_DESCRIPTION_MAX}`}</FieldDescription>}
              </Field>
              <Field data-invalid={invalidDefault || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.defaultValue}>{t('admin.settings.details.default')}</FieldLabel>
                {setting.type === 'boolean' ? (
                  <Select items={booleanItems} value={draft.defaultDraft} onValueChange={(next: string | null) => next !== null && setDraft({ ...draft, defaultDraft: next })} disabled={pending}>
                    <SelectTrigger id={ids.defaultValue} size="sm" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {booleanItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id={ids.defaultValue}
                    size="compact"
                    autoComplete="off"
                    inputMode={setting.type === 'number' ? 'decimal' : 'text'}
                    value={draft.defaultDraft}
                    disabled={pending}
                    aria-invalid={invalidDefault || undefined}
                    onChange={(event) => setDraft({ ...draft, defaultDraft: event.target.value })}
                  />
                )}
                {invalidDefault ? <FieldError>{t('admin.settings.invalid')}</FieldError> : null}
              </Field>
            </FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('admin.catalogue.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={ids.form} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.settings.save')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
