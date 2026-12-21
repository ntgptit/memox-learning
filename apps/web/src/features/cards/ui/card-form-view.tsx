import { ChevronDownIcon, EllipsisIcon } from 'lucide-react'
import { useEffect, useEffectEvent, type KeyboardEvent } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { CardSideName } from '@/features/catalogue'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink } from '@/shared/ui'

import { NO_PART_OF_SPEECH, type CardFormValues } from '../domain/card-form-schema'

import { CardFormPreview } from './card-form-preview'

export interface CardSideInfo {
  name: string
  code: string
  genders: readonly { id: number; name: string }[]
}

export interface CardFormViewProps {
  mode: 'new' | 'edit'
  form: UseFormReturn<CardFormValues>
  deckId: string
  deckName: string
  sides: Record<CardSideName, CardSideInfo>
  partsOfSpeech: readonly { id: number; name: string }[]
  duplicates: ReadonlySet<CardSideName>
  submitting: boolean
  addedCount: number
  notice: MessageId | null
  onSubmit: (values: CardFormValues) => void
  onSaveAndClose?: (values: CardFormValues) => void
  menu?: { excluded: boolean; onExcludedChange: (excluded: boolean) => void; onMove: () => void; onRelearn: () => void; onDelete: () => void }
}

const SIDE_LABEL = { first: 'card.editor.front', second: 'card.editor.back' } as const
const BLOCKING_OVERLAY =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="sheet-content"][data-open], [data-slot="dropdown-menu-content"][data-open], [data-slot="popover-content"][data-open], [data-slot="select-content"][data-open]'

function PartOfSpeechSelect({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: readonly { value: string; label: string }[] }) {
  return (
    <Select items={options} value={value} onValueChange={(next: string | null) => onChange(next ?? NO_PART_OF_SPEECH)}>
      <SelectTrigger id="card-part-of-speech" className="w-full">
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

export function CardFormView(props: CardFormViewProps) {
  const t = useT()
  const { mode, form, deckId, deckName, sides, partsOfSpeech, duplicates, submitting, addedCount, notice, onSubmit, onSaveAndClose, menu } = props
  const { register, handleSubmit, control, formState } = form
  const errors = formState.errors
  const [word, reading, meaning] = useWatch({ control, name: ['first.text', 'first.transcription', 'second.text'] })
  const blocked = notice !== null
  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.nativeEvent.isComposing) return
    if (submitting || blocked || document.querySelector(BLOCKING_OVERLAY) !== null) return
    event.preventDefault()
    void handleSubmit(onSubmit)()
  }
  const runShortcut = useEffectEvent((closeAfter: boolean) => {
    if (submitting || blocked) return
    if (closeAfter && mode === 'new' && onSaveAndClose !== undefined) {
      void handleSubmit(onSaveAndClose)()
      return
    }
    void handleSubmit(onSubmit)()
  })
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key !== 'Enter') return
      if (document.querySelector(BLOCKING_OVERLAY) !== null) return
      event.preventDefault()
      runShortcut(event.shiftKey)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const posOptions = [{ value: NO_PART_OF_SPEECH, label: t('card.editor.noPartOfSpeech') }, ...partsOfSpeech.map((part) => ({ value: String(part.id), label: part.name }))]
  const detailsOpen = (['first', 'second'] as const).some((side) => {
    const value = form.getValues(side)
    return value.transcription !== '' || value.example !== '' || value.note !== '' || value.genderIds.length > 0
  })

  const genders = (side: CardSideName) =>
    sides[side].genders.length === 0 ? null : (
      <Controller
        name={`${side}.genderIds`}
        control={control}
        render={({ field }) => (
          <FieldSet>
            <FieldLegend variant="label">{t('card.editor.genders')}</FieldLegend>
            <ToggleGroup multiple value={field.value.map(String)} onValueChange={(value: string[]) => field.onChange(value.map(Number))} className="flex-wrap">
              {sides[side].genders.map((gender) => (
                <ToggleGroupItem key={gender.id} value={String(gender.id)}>
                  {gender.name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FieldSet>
        )}
      />
    )

  const details = (side: CardSideName) => (
    <FieldGroup>
      <p className="type-label text-muted-foreground">{t(SIDE_LABEL[side], { language: sides[side].name })}</p>
      <Field>
        <FieldLabel htmlFor={`card-${side}-transcription`}>{t('card.editor.transcription')}</FieldLabel>
        <Input id={`card-${side}-transcription`} lang={sides[side].code} autoComplete="off" {...register(`${side}.transcription`)} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`card-${side}-example`}>{t('card.editor.example')}</FieldLabel>
        <Textarea id={`card-${side}-example`} lang={sides[side].code} {...register(`${side}.example`)} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`card-${side}-note`}>{t('card.editor.note')}</FieldLabel>
        <Textarea id={`card-${side}-note`} {...register(`${side}.note`)} />
      </Field>
      {genders(side)}
    </FieldGroup>
  )

  const showAdded = mode === 'new' && addedCount > 0

  return (
    <div className="flex flex-1 flex-col bg-surface-tint pb-10 md:pb-16">
      <div className="mx-auto flex w-full max-w-275 flex-col gap-6 px-4 pt-5 md:gap-8 md:px-6 md:pt-8">
        <div data-part="cl" className="flex items-center gap-3 rounded-3xl border border-border bg-surface-raised px-5 py-3.5 shadow-card-rest">
          <h1 data-part="cl/h1" className="type-heading text-foreground max-md:sr-only md:type-title">{t(mode === 'new' ? 'card.editScreen.addTitle' : 'card.editScreen.editTitle')}</h1>
          <p data-part="cl/chip" data-free-name="" className="max-w-full min-w-0 flex-1 truncate type-label text-pillar-vocab-foreground">{deckName}</p>
          {menu === undefined ? null : (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="icon" className="ml-auto" aria-label={t('card.editScreen.menu')} />}>
                <EllipsisIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuCheckboxItem checked={menu.excluded} onCheckedChange={menu.onExcludedChange}>
                    {t('card.editScreen.exclude')}
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuItem onClick={menu.onMove}>{t('card.move.title')}</DropdownMenuItem>
                  <DropdownMenuItem onClick={menu.onRelearn}>{t('card.bulk.relearn')}</DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem variant="destructive" onClick={menu.onDelete}>
                    {t('card.editScreen.delete')}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {notice === null ? null : (
          <Alert>
            <AlertDescription>{t(notice)}</AlertDescription>
          </Alert>
        )}
        {menu?.excluded ? <p className="type-meta text-muted-foreground">{t('card.editScreen.excludeHint')}</p> : null}
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6 md:gap-8">
          <div data-part="ftwo" className="flex flex-col gap-6 lg:flex-row lg:items-stretch lg:gap-8">
            <div className="min-w-0 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-8 lg:flex-1">
              <FieldGroup data-part="ftwo/fstack">
                <Field data-part="ftwo/fstack/field" data-invalid={errors.first?.text ? true : undefined}>
                  <FieldLabel htmlFor="card-first-text">{t(SIDE_LABEL.first, { language: sides.first.name })}</FieldLabel>
                  <Input id="card-first-text" lang={sides.first.code} autoComplete="off" autoFocus={mode === 'new'} disabled={blocked} aria-invalid={errors.first?.text ? true : undefined} {...register('first.text')} />
                  {errors.first?.text ? <FieldError>{t(errors.first.text.message as MessageId)}</FieldError> : duplicates.has('first') ? <FieldDescription>{t('card.editor.duplicate')}</FieldDescription> : null}
                </Field>
                <Field data-part="ftwo/fstack/field-2" data-invalid={errors.second?.text ? true : undefined}>
                  <FieldLabel htmlFor="card-second-text">{t(SIDE_LABEL.second, { language: sides.second.name })}</FieldLabel>
                  <Textarea id="card-second-text" lang={sides.second.code} disabled={blocked} aria-invalid={errors.second?.text ? true : undefined} onKeyDown={submitOnEnter} {...register('second.text')} />
                  {errors.second?.text ? <FieldError>{t(errors.second.text.message as MessageId)}</FieldError> : duplicates.has('second') ? <FieldDescription>{t('card.editor.duplicate')}</FieldDescription> : null}
                </Field>
                <div data-part="ftwo/fstack/rows" className="border-t border-border">
                  <Collapsible defaultOpen={detailsOpen}>
                    <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 py-4 text-left">
                      <span className="flex min-w-0 flex-col items-start">
                        <span className="type-item text-foreground">{t('card.editor.detailsWithPart')}</span>
                        <span className="type-meta text-muted-foreground">{t('card.editor.optional')}</span>
                      </span>
                      <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-primary motion-safe:transition-transform group-data-panel-open:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="flex flex-col gap-8 pb-2">
                        <Controller
                          name="partOfSpeechId"
                          control={control}
                          render={({ field }) => (
                            <Field>
                              <FieldLabel htmlFor="card-part-of-speech">{t('card.editor.partOfSpeech')}</FieldLabel>
                              <PartOfSpeechSelect value={field.value} onChange={field.onChange} options={posOptions} />
                            </Field>
                          )}
                        />
                        {details('first')}
                        {details('second')}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              </FieldGroup>
            </div>
            <CardFormPreview deckName={deckName} firstCode={sides.first.code} word={word} reading={reading} meaning={meaning} />
          </div>
          <div data-part="actbar" className="flex flex-col gap-3 rounded-3xl border border-border bg-surface-raised px-5 py-4 shadow-card-rest md:flex-row md:items-center md:justify-end md:px-6">
            <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 md:mr-auto', !showAdded && 'max-lg:hidden')}>
              {showAdded ? (
                <p role="status" className="type-label text-foreground">
                  {t('card.editor.addedCount', { count: addedCount })}
                </p>
              ) : null}
              <p className="type-meta text-muted-foreground max-lg:hidden">{t(mode === 'new' ? 'card.editor.shortcutHint' : 'card.editor.saveShortcutHint')}</p>
            </div>
            <ActionGroup className="w-full justify-between md:w-auto md:justify-end">
              {mode === 'new' && onSaveAndClose !== undefined ? (
                <Button data-part="actbar/btn" type="button" variant="outline" size="lg" disabled={submitting || blocked} onClick={() => void handleSubmit(onSaveAndClose)()}>
                  {t('card.editor.save')}
                </Button>
              ) : (
                <AppLink data-part="actbar/btn" to="/decks/$deckId" params={{ deckId }} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                  {t('common.cancel')}
                </AppLink>
              )}
              <Button data-part="actbar/btn-2" type="submit" size="lg" disabled={submitting || blocked}>
                {submitting ? <Spinner data-icon="inline-start" /> : null}
                {t(mode === 'new' ? 'card.editor.add' : 'card.editor.save')}
              </Button>
            </ActionGroup>
          </div>
        </form>
      </div>
    </div>
  )
}
