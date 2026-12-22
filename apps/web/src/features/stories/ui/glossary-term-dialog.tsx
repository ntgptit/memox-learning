import { SearchIcon } from 'lucide-react'
import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import type { DeckCardLookup } from '../hooks/use-deck-card-lookup'
import type { GlossaryTermForm } from '../hooks/use-glossary-term-form'
import type { PartOfSpeechOption } from '../hooks/use-parts-of-speech'

const NO_PART = 'none'

export interface GlossaryTermDialogProps {
  form: GlossaryTermForm
  partsOfSpeech: readonly PartOfSpeechOption[]
  lookup: DeckCardLookup
  onLookup: (word: string) => void
  onClose: () => void
}

function OptionSelect({ id, value, items, onChange }: { id: string; value: string; items: readonly { value: string; label: string }[]; onChange: (value: string) => void }) {
  return (
    <Select items={items} value={value} onValueChange={(next: string | null) => next !== null && onChange(next)}>
      <SelectTrigger id={id} size="sm" className="w-full">
        <SelectValue />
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

function CardLookup({ word, lookup, onLookup, onTake }: { word: string; lookup: DeckCardLookup; onLookup: (word: string) => void; onTake: GlossaryTermForm['takeCard'] }) {
  const t = useT()
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Button type="button" variant="outline" size="sm" className="self-start" disabled={word === '' || lookup.status === 'loading'} onClick={() => onLookup(word)}>
        <SearchIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.stories.term.lookup')}
      </Button>
      {lookup.status === 'error' ? (
        <p role="status" className="type-meta text-muted-foreground">
          {t('admin.stories.term.lookupFailed')}
        </p>
      ) : null}
      {lookup.status === 'ready' && lookup.cards.length === 0 ? (
        <p role="status" className="text-pretty type-meta text-muted-foreground">
          {t('admin.stories.term.lookupEmpty', { word: lookup.word })}
        </p>
      ) : null}
      {lookup.status === 'ready' && lookup.cards.length > 0 ? (
        <ul aria-label={t('admin.stories.term.lookupResults')} className="flex min-w-0 flex-col divide-y divide-border rounded-2xl border border-border bg-surface-tint">
          {lookup.cards.map((card) => (
            <li key={card.id} className="flex min-h-11 min-w-0 items-center gap-3 py-1.5 pr-1.5 pl-4">
              <span className="min-w-0 flex-1 text-pretty break-words type-body text-foreground">
                <strong>{card.front}</strong>
                {` · ${card.meaning} `}
                <span className="text-muted-foreground">{`(${card.deckName})`}</span>
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={() => onTake(card)}>
                {t('admin.stories.term.useCard', { front: card.front })}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export function GlossaryTermDialog({ form, partsOfSpeech, lookup, onLookup, onClose }: GlossaryTermDialogProps) {
  const t = useT()
  const ids = { word: useId(), wordError: useId(), occurrence: useId(), meaning: useId(), transcription: useId(), part: useId(), lemma: useId(), note: useId() }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (form.submit()) onClose()
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t('common.cancel')} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(form.isEditing ? 'admin.stories.term.edit' : 'admin.stories.term.new')}</DialogTitle>
          <DialogDescription>{t('admin.stories.term.hint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={form.problem !== null || undefined}>
                <FieldLabel htmlFor={ids.word}>{t('admin.stories.term.word')}</FieldLabel>
                <Input id={ids.word} size="compact" required autoComplete="off" value={form.word} aria-invalid={form.problem !== null || undefined} aria-describedby={form.problem === null ? undefined : ids.wordError} onChange={(event) => form.setWord(event.target.value)} />
                {form.problem === null ? null : <FieldError id={ids.wordError}>{t(`admin.stories.term.problem.${form.problem}`)}</FieldError>}
                <CardLookup word={form.word.trim()} lookup={lookup} onLookup={onLookup} onTake={form.takeCard} />
              </Field>
              {form.occurrences.length > 1 ? (
                <Field>
                  <FieldLabel htmlFor={ids.occurrence}>{t('admin.stories.term.occurrence')}</FieldLabel>
                  <OptionSelect id={ids.occurrence} value={String(form.occurrence)} items={form.occurrences.map((context, index) => ({ value: String(index), label: t('admin.stories.term.occurrenceOption', { number: index + 1, context }) }))} onChange={(value) => form.setOccurrence(Number(value))} />
                </Field>
              ) : null}
              <FieldSet className="min-w-0">
                <FieldLegend variant="label">{t('admin.stories.term.meanings')}</FieldLegend>
                <FieldDescription>{t('admin.stories.term.meaningsHint')}</FieldDescription>
                {form.languages.map((language) => (
                  <Field key={language.id}>
                    <FieldLabel htmlFor={`${ids.meaning}-${language.id}`}>{t('admin.stories.term.meaning', { language: language.name })}</FieldLabel>
                    <Textarea id={`${ids.meaning}-${language.id}`} value={form.meanings[String(language.id)] ?? ''} onChange={(event) => form.setMeaning(language.id, event.target.value)} />
                  </Field>
                ))}
              </FieldSet>
              <div className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor={ids.transcription}>{t('admin.stories.term.transcription')}</FieldLabel>
                  <Input id={ids.transcription} size="compact" autoComplete="off" value={form.transcription} onChange={(event) => form.setTranscription(event.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor={ids.lemma}>{t('admin.stories.term.lemma')}</FieldLabel>
                  <Input id={ids.lemma} size="compact" autoComplete="off" value={form.lemma} onChange={(event) => form.setLemma(event.target.value)} />
                </Field>
              </div>
              {partsOfSpeech.length > 0 ? (
                <Field>
                  <FieldLabel htmlFor={ids.part}>{t('admin.stories.term.partOfSpeech')}</FieldLabel>
                  <OptionSelect
                    id={ids.part}
                    value={form.partOfSpeechId === null ? NO_PART : String(form.partOfSpeechId)}
                    items={[{ value: NO_PART, label: t('admin.stories.term.noPartOfSpeech') }, ...partsOfSpeech.map((item) => ({ value: String(item.id), label: item.label }))]}
                    onChange={(value) => form.setPartOfSpeechId(value === NO_PART ? null : Number(value))}
                  />
                </Field>
              ) : null}
              <Field>
                <FieldLabel htmlFor={ids.note}>{t('admin.stories.term.note')}</FieldLabel>
                <Textarea id={ids.note} value={form.note} onChange={(event) => form.setNote(event.target.value)} />
              </Field>
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <ActionGroup className="sm:justify-end">
              <DialogClose render={<Button variant="outline" />}>{t('common.cancel')}</DialogClose>
              <Button type="submit" disabled={!form.canSubmit}>
                {t('admin.stories.save')}
              </Button>
            </ActionGroup>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
