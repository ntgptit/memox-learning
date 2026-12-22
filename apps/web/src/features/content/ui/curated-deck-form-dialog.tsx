import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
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

import type { ContentSource, ContentTag } from '../data/content-admin'
import type { LanguageOption } from '../data/curated-decks-admin'
import { deckProblems, type DeckDraft } from '../domain/curated-deck'

export interface CuratedDeckFormDialogProps {
  initial: DeckDraft
  languages: readonly LanguageOption[]
  sources: readonly ContentSource[]
  tags: readonly ContentTag[]
  pending: boolean
  onSubmit: (draft: DeckDraft) => void
  onClose: () => void
}

export function OptionSelect({ id, value, items, placeholder, invalid, disabled, onChange }: { id: string; value: string | null; items: readonly { value: string; label: string }[]; placeholder?: string; invalid?: boolean; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <Select items={items} value={value} onValueChange={(next: string | null) => next !== null && onChange(next)} disabled={disabled}>
      <SelectTrigger id={id} size="sm" className="w-full" aria-invalid={invalid || undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function TagCheckbox({ id, name, checked, disabled, onChange }: { id: string; name: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Field orientation="horizontal" data-disabled={disabled || undefined}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next === true)} />
      <FieldContent>
        <FieldLabel htmlFor={id}>
          <span data-free-name="" className="min-w-0 text-pretty break-words type-body text-foreground">
            {name}
          </span>
        </FieldLabel>
      </FieldContent>
    </Field>
  )
}

export function CuratedDeckFormDialog({ initial, languages, sources, tags, pending, onSubmit, onClose }: CuratedDeckFormDialogProps) {
  const t = useT()
  const ids = { form: useId(), first: useId(), second: useId(), firstName: useId(), secondName: useId(), description: useId(), source: useId() }
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const problems = tried ? deckProblems(draft) : []
  const subDeck = initial.id === null && initial.parentId !== null
  const title = initial.id !== null ? t('admin.decks.edit') : subDeck ? t('admin.decks.newSub') : t('admin.decks.new')
  const languageItems = languages.map((language) => ({ value: String(language.id), label: language.name }))
  const sourceItems = sources.map((source) => ({ value: source.id, label: source.name }))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    const found = deckProblems(draft)
    const first = found[0]
    if (first !== undefined) {
      document.getElementById({ name: ids.firstName, source: ids.source, languages: ids.second }[first])?.focus()
      return
    }
    onSubmit({ ...draft, firstName: draft.firstName.trim(), secondName: draft.secondName.trim() })
  }
  return (
    <ResponsiveOverlay open onOpenChange={(open) => !open && !pending && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')} className="sm:max-w-xl">
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{title}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t(subDeck ? 'admin.decks.subDialogHint' : 'admin.decks.dialogHint')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <Field data-disabled={pending || undefined}>
                  <FieldLabel htmlFor={ids.first}>{t('admin.decks.firstLanguage')}</FieldLabel>
                  <OptionSelect id={ids.first} value={String(draft.firstLanguageId)} items={languageItems} disabled={pending || subDeck} onChange={(id) => setDraft({ ...draft, firstLanguageId: Number(id) })} />
                </Field>
                <Field data-invalid={problems.includes('languages') || undefined} data-disabled={pending || undefined}>
                  <FieldLabel htmlFor={ids.second}>{t('admin.decks.secondLanguage')}</FieldLabel>
                  <OptionSelect id={ids.second} value={String(draft.secondLanguageId)} items={languageItems} invalid={problems.includes('languages')} disabled={pending || subDeck} onChange={(id) => setDraft({ ...draft, secondLanguageId: Number(id) })} />
                  {problems.includes('languages') ? <FieldError>{t('admin.decks.sameLanguage')}</FieldError> : null}
                </Field>
              </div>
              <Field data-invalid={problems.includes('name') || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.firstName}>{t('admin.decks.firstName')}</FieldLabel>
                <Input id={ids.firstName} size="compact" maxLength={120} autoComplete="off" value={draft.firstName} disabled={pending} aria-invalid={problems.includes('name') || undefined} onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} />
              </Field>
              <Field data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.secondName}>{t('admin.decks.secondName')}</FieldLabel>
                <Input id={ids.secondName} size="compact" maxLength={120} autoComplete="off" value={draft.secondName} disabled={pending} onChange={(event) => setDraft({ ...draft, secondName: event.target.value })} />
              </Field>
              <Field data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.description}>{t('admin.decks.description')}</FieldLabel>
                <Textarea id={ids.description} maxLength={1000} value={draft.description} disabled={pending} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
              </Field>
              <Field data-invalid={problems.includes('source') || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.source}>{t('admin.decks.source')}</FieldLabel>
                <OptionSelect id={ids.source} value={draft.sourceId === '' ? null : draft.sourceId} items={sourceItems} placeholder={t('admin.media.upload.pickSource')} invalid={problems.includes('source')} disabled={pending} onChange={(sourceId) => setDraft({ ...draft, sourceId })} />
                {problems.includes('source') ? <FieldError>{t('admin.media.upload.sourceHint')}</FieldError> : <FieldDescription>{t('admin.media.upload.sourceHint')}</FieldDescription>}
              </Field>
              {tags.length > 0 ? (
                <FieldSet data-disabled={pending || undefined} className="min-w-0">
                  <FieldLegend variant="label">{t('admin.decks.tags')}</FieldLegend>
                  <FieldGroup data-slot="checkbox-group" className="grid grid-cols-1 sm:grid-cols-2">
                    {tags.map((tag) => (
                      <TagCheckbox key={tag.id} id={`${ids.source}-tag-${tag.id}`} name={tag.name} checked={draft.tagIds.includes(tag.id)} disabled={pending} onChange={(checked) => setDraft({ ...draft, tagIds: checked ? [...draft.tagIds, tag.id] : draft.tagIds.filter((id) => id !== tag.id) })} />
                    ))}
                  </FieldGroup>
                </FieldSet>
              ) : null}
            </FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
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
