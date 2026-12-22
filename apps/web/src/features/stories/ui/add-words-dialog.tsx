import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import type { StoryWord } from '../domain/story-words'

const OWN_DECK = 'own'

export interface AddWordsDialogProps {
  words: readonly StoryWord[] | null
  decks: readonly { id: string; name: string }[] | null
  deckId: string
  defaultDeckName: string
  busy: boolean
  onDeckChange: (deckId: string) => void
  onClose: () => void
  onSubmit: () => void
}

export function AddWordsDialog({ words, decks, deckId, defaultDeckName, busy, onDeckChange, onClose, onSubmit }: AddWordsDialogProps) {
  const t = useT()
  const items = [{ value: OWN_DECK, label: defaultDeckName }, ...(decks ?? []).map((deck) => ({ value: deck.id, label: deck.name }))]
  const loading = decks === null
  const single = words !== null && words.length === 1 ? words[0] : undefined
  return (
    <ResponsiveOverlay open={words !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{single === undefined ? t('story.words.addMany', { count: words?.length ?? 0 }) : t('story.words.addOne', { word: single.front })}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('story.words.hint')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <Field data-disabled={loading || undefined}>
            <FieldLabel htmlFor="story-words-deck">{t('story.words.deck')}</FieldLabel>
            <Select items={items} value={deckId === '' ? OWN_DECK : deckId} onValueChange={(value: string | null) => onDeckChange(value === null || value === OWN_DECK ? '' : value)} disabled={loading}>
              <SelectTrigger id="story-words-deck" className="w-full">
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
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" disabled={busy} onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button disabled={busy || loading} onClick={onSubmit}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {t('story.words.add')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
