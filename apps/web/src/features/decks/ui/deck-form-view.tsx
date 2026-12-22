import { ArrowLeftRightIcon, ChevronDownIcon } from 'lucide-react'
import { useEffect, useEffectEvent } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { DECK_NAME_MAX_LENGTH, languagePairLabel } from '@/features/catalogue'
import { useT } from '@/shared/hooks/use-t'
import type { MessageId } from '@/l10n/messages'
import { localizeLanguageOptions } from '@/shared/lib/language-name'
import { AppLink, ActionGroup, DeckCover, IllustrationPicker, SectionSurface } from '@/shared/ui'

import { NO_PARENT, type DeckFormOption, type DeckFormValues } from '../domain/deck-form-schema'

import { DECK_PAGE_SHELL, DeckMist } from './deck-blocks'

export interface DeckFormViewProps {
  mode: 'create' | 'edit'
  form: UseFormReturn<DeckFormValues>
  languages: readonly DeckFormOption[]
  parents: readonly DeckFormOption[]
  languagesLocked: boolean
  submitting: boolean
  onSubmit: (values: DeckFormValues) => void
  backDeckId: string | null
  notice: MessageId | null
  previewMeta: string
  previewTerms?: readonly string[]
  previewSeedId: string
  previewKind?: 'deck' | 'folder'
  deckId: string | null
}

const BLOCKING_OVERLAY =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="sheet-content"][data-open], [data-slot="dropdown-menu-content"][data-open], [data-slot="popover-content"][data-open], [data-slot="select-content"][data-open]'

const message = (t: ReturnType<typeof useT>, id: string | undefined) => (id === undefined ? undefined : t(id as MessageId))

function OptionSelect({ id, options, value, onChange, disabled, invalid, placeholder, ariaLabel }: { id: string; options: readonly { value: string | null; label: string }[]; value: string; onChange: (value: string) => void; disabled?: boolean; invalid?: boolean; placeholder?: string; ariaLabel?: string }) {
  const items = placeholder === undefined ? options : [{ value: null, label: placeholder }, ...options]
  return (
    <Select items={items} value={value === '' ? null : value} onValueChange={(next: string | null) => onChange(next ?? '')} disabled={disabled}>
      <SelectTrigger id={id} className="w-full" aria-label={ariaLabel} aria-invalid={invalid || undefined}>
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
  )
}

export function DeckFormView({ mode, form, languages, parents, languagesLocked, submitting, onSubmit, backDeckId, notice, previewMeta, previewSeedId, previewKind = 'deck', deckId }: DeckFormViewProps) {
  const t = useT()
  const { locale } = useIntl()
  const { control, register, handleSubmit, formState, getValues, setValue } = form
  const errors = formState.errors
  const languageOptions = localizeLanguageOptions(languages, locale).map((language) => ({ value: language.id, label: language.label }))
  const parentOptions = [{ value: NO_PARENT, label: t('deck.form.noParent') }, ...parents.map((parent) => ({ value: parent.id, label: parent.label }))]
  const swap = () => {
    const { firstLanguageId, secondLanguageId } = getValues()
    setValue('firstLanguageId', secondLanguageId, { shouldDirty: true, shouldValidate: formState.isSubmitted })
    setValue('secondLanguageId', firstLanguageId, { shouldDirty: true, shouldValidate: formState.isSubmitted })
  }
  const backClass = buttonVariants({ variant: 'outline', size: 'lg' })
  const back = backDeckId === null ? <AppLink data-part="actbar/btn" to="/decks" className={backClass}>{t('common.cancel')}</AppLink> : <AppLink data-part="actbar/btn" to="/decks/$deckId" params={{ deckId: backDeckId }} className={backClass}>{t('common.cancel')}</AppLink>
  const [name, firstLanguageId, secondLanguageId, illustrationKey] = useWatch({ control, name: ['firstName', 'firstLanguageId', 'secondLanguageId', 'illustrationKey'] })
  const codes = new Map(languages.flatMap((language) => (language.code === undefined ? [] : [[Number(language.id), language.code] as const])))
  const pairLabel = languagePairLabel(codes, Number(firstLanguageId), Number(secondLanguageId))
  const detailsOpen = Boolean(getValues('author') || getValues('place') || getValues('note') || getValues('link'))
  const blocked = submitting || notice !== null
  const submitShortcut = useEffectEvent(() => {
    if (!blocked) void handleSubmit(onSubmit)()
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key !== 'Enter') return
      if (document.querySelector(BLOCKING_OVERLAY) !== null) return
      event.preventDefault()
      submitShortcut()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className={DECK_PAGE_SHELL}>
      <DeckMist />
      <div className="relative mx-auto flex w-full max-w-275 flex-col gap-6 px-4 pt-5 md:gap-8 md:px-6 md:pt-8">
        <h1 data-part="h1" className="type-heading text-foreground max-md:sr-only md:type-title">{t(mode === 'create' ? 'deck.create.title' : 'deck.edit.title')}</h1>
        {notice === null ? null : (
          <Alert>
            <AlertDescription>{t(notice)}</AlertDescription>
          </Alert>
        )}
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6 md:gap-8">
          <div data-part="ftwo" className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <SectionSurface className="@container min-w-0 p-5 md:p-8 lg:max-w-150 lg:flex-1">
              <FieldGroup data-part="ftwo/fstack">
                <Field data-part="ftwo/fstack/field" data-invalid={errors.firstName ? true : undefined}>
                  <FieldLabel htmlFor="deck-name">{t('deck.form.name')}</FieldLabel>
                  <Input id="deck-name" autoComplete="off" maxLength={DECK_NAME_MAX_LENGTH} aria-invalid={errors.firstName ? true : undefined} {...register('firstName')} />
                  {errors.firstName ? <FieldError>{t(errors.firstName.message as MessageId, { max: DECK_NAME_MAX_LENGTH })}</FieldError> : <FieldDescription>{t('deck.form.nameHint', { max: DECK_NAME_MAX_LENGTH })}</FieldDescription>}
                </Field>
                <div data-part="ftwo/fstack/pair" className="flex flex-col gap-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <Controller
                      name="firstLanguageId"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid || undefined} data-disabled={languagesLocked || undefined} className="min-w-0 flex-1">
                          <FieldLabel htmlFor="deck-first-language">
                            <span className="large-type:max-sm:hidden">{t('deck.form.firstLanguage')}</span>
                            <span className="hidden large-type:max-sm:inline">{t('card.editor.frontSide')}</span>
                          </FieldLabel>
                          <OptionSelect id="deck-first-language" ariaLabel={t('deck.form.firstLanguage')} options={languageOptions} value={field.value} onChange={field.onChange} disabled={languagesLocked} invalid={fieldState.invalid} placeholder={t('deck.form.languagePlaceholder')} />
                          {fieldState.error ? <FieldError>{message(t, fieldState.error.message)}</FieldError> : null}
                        </Field>
                      )}
                    />
                    <Button type="button" variant="outline" size="icon" aria-label={t('deck.form.swapLanguages')} onClick={swap} disabled={languagesLocked} className="self-center sm:mb-1">
                      <ArrowLeftRightIcon />
                    </Button>
                    <Controller
                      name="secondLanguageId"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid || undefined} data-disabled={languagesLocked || undefined} className="min-w-0 flex-1">
                          <FieldLabel htmlFor="deck-second-language">
                            <span className="large-type:max-sm:hidden">{t('deck.form.secondLanguage')}</span>
                            <span className="hidden large-type:max-sm:inline">{t('card.editor.backSide')}</span>
                          </FieldLabel>
                          <OptionSelect id="deck-second-language" ariaLabel={t('deck.form.secondLanguage')} options={languageOptions} value={field.value} onChange={field.onChange} disabled={languagesLocked} invalid={fieldState.invalid} placeholder={t('deck.form.languagePlaceholder')} />
                          {fieldState.error ? <FieldError>{message(t, fieldState.error.message)}</FieldError> : null}
                        </Field>
                      )}
                    />
                  </div>
                  {languagesLocked ? <p className="type-meta text-muted-foreground">{t('deck.form.languagesLocked')}</p> : null}
                </div>
                <Controller
                  name="parentId"
                  control={control}
                  render={({ field }) => (
                    <Field data-part="ftwo/fstack/field-2">
                      <FieldLabel htmlFor="deck-parent">{t('deck.form.parent')}</FieldLabel>
                      <OptionSelect id="deck-parent" options={parentOptions} value={field.value} onChange={field.onChange} />
                      <FieldDescription>{t('deck.form.parentHint')}</FieldDescription>
                    </Field>
                  )}
                />
                <Controller
                  name="illustrationKey"
                  control={control}
                  render={({ field }) => <IllustrationPicker className="**:max-w-full" value={field.value} onValueChange={field.onChange} {...(deckId === null ? {} : { seed: deckId })} />}
                />
                <div data-part="ftwo/fstack/rows" className="border-t border-border">
                  <Collapsible defaultOpen={detailsOpen}>
                    <CollapsibleTrigger render={<Button type="button" variant="row" size="row" className="group justify-between px-0 py-4" />}>
                      <span className="flex min-w-0 flex-1 flex-col items-start">
                        <span className="max-w-full type-item text-foreground">{t('deck.form.more')}</span>
                        <span className="max-w-full type-meta text-muted-foreground">{t('deck.form.detailsToggle')}</span>
                      </span>
                      <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-primary motion-safe:transition-transform group-data-panel-open:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <FieldGroup className="pb-2">
                        <Field>
                          <FieldLabel htmlFor="deck-author">{t('deck.form.author')}</FieldLabel>
                          <Input id="deck-author" autoComplete="off" {...register('author')} />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="deck-place">{t('deck.form.place')}</FieldLabel>
                          <Input id="deck-place" autoComplete="off" {...register('place')} />
                        </Field>
                        <Field data-invalid={errors.link ? true : undefined}>
                          <FieldLabel htmlFor="deck-link">{t('deck.form.link')}</FieldLabel>
                          <Input id="deck-link" type="url" inputMode="url" autoComplete="off" aria-invalid={errors.link ? true : undefined} {...register('link')} />
                          {errors.link ? <FieldError>{message(t, errors.link.message)}</FieldError> : null}
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="deck-note">{t('deck.form.note')}</FieldLabel>
                          <Textarea id="deck-note" {...register('note')} />
                        </Field>
                      </FieldGroup>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              </FieldGroup>
            </SectionSurface>
            <SectionSurface
              as="aside"
              surface="tray"
              data-part="ftwo/sticky"
              aria-label={t('deck.form.preview')}
              className="@container flex flex-col gap-4 p-5 max-lg:hidden md:p-6 lg:sticky lg:top-24 lg:w-95 lg:shrink-0"
            >
              <p data-part="ftwo/sticky/meta" className="type-label text-muted-foreground">{t('deck.form.preview')}</p>
              <DeckCover
                kind={previewKind}
                pair={pairLabel}
                illustration={{ key: illustrationKey, seed: deckId ?? previewSeedId }}
              />
              <div className="flex flex-col gap-1">
                <p data-part="ftwo/sticky/cv-t" className="truncate type-item text-foreground">{name || t('deck.form.name')}</p>
                <p data-part="ftwo/sticky/cv-s" className="type-meta text-muted-foreground">{previewMeta}</p>
              </div>
            </SectionSurface>
          </div>
          <SectionSurface data-part="actbar" radius="lg" className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-end md:px-6">
            <p className="type-meta text-muted-foreground max-lg:hidden md:mr-auto">{t('card.editor.saveShortcutHint')}</p>
            <ActionGroup className="w-full flex-wrap justify-between md:w-auto md:justify-end">
              {back}
              <Button data-part="actbar/btn-2" type="submit" size="lg" disabled={blocked}>
                {submitting ? <Spinner data-icon="inline-start" /> : null}
                {t(mode === 'create' ? 'deck.form.create' : 'deck.form.save')}
              </Button>
            </ActionGroup>
          </SectionSurface>
        </form>
      </div>
    </div>
  )
}
