import { useId } from 'react'

import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

export interface ImportLanguageOption {
  value: string
  label: string
}

export interface ImportDeckStepProps {
  deckName: string
  onDeckNameChange: (name: string) => void
  nameReadOnly: boolean
  maxNameLength: number
  languages: readonly ImportLanguageOption[]
  firstLanguageId: string
  secondLanguageId: string
  onLanguageChange: (side: 'first' | 'second', id: string) => void
  nameError: string | null
  languageError: string | null
  previewCards: readonly { first: string; second: string }[]
  previewTotal: number
}

function LanguageSelect({ id, label, shortLabel, options, value, onChange, invalid }: { id: string; label: string; shortLabel: string; options: readonly ImportLanguageOption[]; value: string; onChange: (value: string) => void; invalid: boolean }) {
  const t = useT()
  const items = [{ value: null, label: t('deck.form.languagePlaceholder') }, ...options]
  return (
    <Field data-invalid={invalid || undefined} className="min-w-0 flex-1">
      <FieldLabel htmlFor={id}>
        <span className="large-type:max-sm:hidden">{label}</span>
        <span className="hidden large-type:max-sm:inline">{shortLabel}</span>
      </FieldLabel>
      <Select items={items} value={value === '' ? null : value} onValueChange={(next: string | null) => onChange(next ?? '')}>
        <SelectTrigger id={id} className="w-full" aria-label={label} aria-invalid={invalid || undefined}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}

export function ImportDeckStep(props: ImportDeckStepProps) {
  const t = useT()
  const nameId = useId()
  const firstId = useId()
  const secondId = useId()
  const previewId = useId()
  const more = props.previewTotal - props.previewCards.length

  return (
    <div className="flex flex-col gap-6">
      <SectionSurface className="p-5 md:p-8">
        <FieldGroup>
          <Field data-invalid={props.nameError === null ? undefined : true}>
            <FieldLabel htmlFor={nameId}>{t('import.deckName')}</FieldLabel>
            <Input
              id={nameId}
              autoComplete="off"
              value={props.deckName}
              readOnly={props.nameReadOnly}
              maxLength={props.maxNameLength}
              aria-invalid={props.nameError === null ? undefined : true}
              onChange={(event) => props.onDeckNameChange(event.target.value)}
            />
            {props.nameError === null ? null : <FieldError>{props.nameError}</FieldError>}
          </Field>
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <LanguageSelect id={firstId} label={t('deck.form.firstLanguage')} shortLabel={t('card.editor.frontSide')} options={props.languages} value={props.firstLanguageId} onChange={(id) => props.onLanguageChange('first', id)} invalid={props.languageError !== null && props.firstLanguageId === ''} />
              <LanguageSelect id={secondId} label={t('deck.form.secondLanguage')} shortLabel={t('card.editor.backSide')} options={props.languages} value={props.secondLanguageId} onChange={(id) => props.onLanguageChange('second', id)} invalid={props.languageError !== null && props.secondLanguageId === ''} />
            </div>
            {props.languageError === null ? null : <FieldError>{props.languageError}</FieldError>}
          </div>
        </FieldGroup>
      </SectionSurface>
      <SectionSurface as="section" aria-labelledby={previewId} className="flex flex-col gap-4 p-5 md:p-6">
        <h2 id={previewId} className="type-item text-foreground">
          {t('import.preview.cards')}
        </h2>
        <ul className="flex flex-col divide-y divide-border">
          {props.previewCards.map((card, index) => (
            <li key={index} className="grid grid-cols-1 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-2 sm:items-baseline sm:gap-4">
              <span className="min-w-0 type-item break-words text-foreground">{card.first}</span>
              <span className="min-w-0 type-body break-words text-muted-foreground">{card.second}</span>
            </li>
          ))}
        </ul>
        {more > 0 ? <p className="type-meta text-muted-foreground">{t('import.preview.more', { count: more })}</p> : null}
      </SectionSurface>
    </div>
  )
}
