import { XIcon } from 'lucide-react'
import { useId } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel, FieldSet, FieldLegend } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/shared/hooks/use-t'

export interface LanguageChoice {
  id: number
  name: string
}

export interface AdminStoryLanguagesProps {
  value: readonly number[]
  textLanguageId: number
  languages: readonly LanguageChoice[]
  max: number
  busy: boolean
  missing: boolean
  onChange: (ids: number[]) => void
}

export function AdminStoryLanguages({ value, textLanguageId, languages, max, busy, missing, onChange }: AdminStoryLanguagesProps) {
  const t = useT()
  const addId = useId()
  const nameOf = (id: number) => languages.find((language) => language.id === id)?.name ?? String(id)
  const free = languages.filter((language) => language.id !== textLanguageId && !value.includes(language.id))
  const canAdd = value.length < max && free.length > 0
  return (
    <FieldSet data-invalid={missing || undefined} data-disabled={busy || undefined} className="min-w-0">
      <FieldLegend variant="label">{t('admin.stories.field.translationLanguages')}</FieldLegend>
      {value.length > 0 ? (
        <ul aria-label={t('admin.stories.field.translationLanguages')} className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-tint">
          {value.map((id, index) => (
            <li key={id} className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4 md:pl-5">
              <span data-free-name="" className="min-w-0 flex-1 text-pretty type-body text-foreground">
                {nameOf(id)}
              </span>
              {index === 0 ? <Badge variant="secondary">{t('admin.stories.field.translationPrimary')}</Badge> : null}
              <Button variant="ghost" size="icon" disabled={busy} aria-label={t('admin.stories.field.translationRemove', { language: nameOf(id) })} onClick={() => onChange(value.filter((kept) => kept !== id))}>
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {canAdd ? (
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor={addId}>{t('admin.stories.field.translationAdd')}</FieldLabel>
          <Select items={free.map((language) => ({ value: String(language.id), label: language.name }))} value={null} onValueChange={(next: string | null) => next !== null && onChange([...value, Number(next)])} disabled={busy}>
            <SelectTrigger id={addId} size="sm" className="w-full" aria-invalid={missing || undefined}>
              <SelectValue placeholder={t('admin.stories.field.translationAddPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {free.map((language) => (
                  <SelectItem key={language.id} value={String(language.id)}>
                    {language.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      ) : null}
      {missing ? <FieldError>{t('admin.stories.field.translationRequired')}</FieldError> : null}
    </FieldSet>
  )
}
