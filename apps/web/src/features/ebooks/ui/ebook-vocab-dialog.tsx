import type { EbookVocabRef } from '@memox/ebook-templates/renderer'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import type { PersonalVocabDeck } from '../data/ebook-vocab-cards'

const DEFAULT_DECK_VALUE = '__default__'

export interface EbookVocabDialogProps {
  vocab: EbookVocabRef | null
  bookTitle: string
  decks: readonly PersonalVocabDeck[]
  saving: boolean
  onClose: () => void
  onSave: (deckId: string | null) => void
}

export function EbookVocabDialog({
  vocab,
  bookTitle,
  decks,
  saving,
  onClose,
  onSave,
}: EbookVocabDialogProps) {
  const t = useT()
  const [selectedDeckValue, setSelectedDeckValue] = useState<string>(DEFAULT_DECK_VALUE)

  const items = [
    { value: DEFAULT_DECK_VALUE, label: t('ebooks.vocab.defaultDeckOption', { title: bookTitle }) },
    ...decks.map((deck) => ({ value: deck.id, label: deck.name })),
  ]

  const currentValue = items.some((item) => item.value === selectedDeckValue) ? selectedDeckValue : DEFAULT_DECK_VALUE

  return (
    <Dialog
      open={vocab !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('ebooks.vocab.title')}</DialogTitle>
          <DialogDescription>{t('ebooks.vocab.description')}</DialogDescription>
        </DialogHeader>

        {vocab !== null ? (
          <DialogBody>
            <div className="flex flex-col gap-1 rounded-2xl border border-border bg-muted p-4">
              <p className="type-heading text-foreground">{vocab.term}</p>
              {vocab.romanization ? (
                <p className="type-meta text-muted-foreground">{vocab.romanization}</p>
              ) : null}
              {vocab.meaning ? (
                <p className="type-body text-foreground">{vocab.meaning}</p>
              ) : null}
            </div>

            <Field>
              <FieldLabel>{t('ebooks.vocab.deckLabel')}</FieldLabel>
              <Select
                items={items}
                value={currentValue}
                onValueChange={(next: string | null) => {
                  if (next !== null) setSelectedDeckValue(next)
                }}
              >
                <SelectTrigger className="w-full" aria-label={t('ebooks.vocab.deckLabel')}>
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
            </Field>
          </DialogBody>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            disabled={saving || vocab === null}
            onClick={() => onSave(currentValue === DEFAULT_DECK_VALUE ? null : currentValue)}
          >
            {saving ? <Spinner data-icon="inline-start" /> : null}
            {t('ebooks.vocab.saveAction')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
