import { LinkIcon, XIcon } from 'lucide-react'
import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

import type { LinkedDeck, StoryDecks } from '../data/story-deck-rpc'

export function AdminStoryDecks({ decks, languages, isLearnable, busy, onChange }: { decks: StoryDecks; languages: readonly { id: number; name: string }[]; isLearnable: boolean; busy: boolean; onChange: (deckIds: string[]) => void }) {
  const t = useT()
  const id = useId()
  const [picked, setPicked] = useState<string | null>(null)
  const linkedIds = decks.linked.map((deck) => deck.id)
  const free = decks.options.filter((deck) => !linkedIds.includes(deck.id))
  const choice = free.some((deck) => deck.id === picked) ? picked : null
  const languageOf = (deck: LinkedDeck) => languages.find((language) => language.id === deck.languageId)?.name
  const label = (deck: LinkedDeck) => [deck.name, languageOf(deck), t('admin.stories.decks.cards', { count: deck.cardCount })].filter((part) => part !== undefined).join(' · ')
  return (
    <SectionSurface as="section" radius="lg" aria-labelledby="story-decks" className="flex min-w-0 flex-col gap-4 p-5 md:p-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="story-decks" className="type-heading text-foreground">
          {t('admin.stories.decks.heading')}
        </h2>
        <p className="text-pretty type-meta text-muted-foreground">{t(isLearnable ? 'admin.stories.decks.hint' : 'admin.stories.decks.notLearnable')}</p>
      </div>
      {!isLearnable ? null : decks.linked.length === 0 ? (
        <p className="type-body text-muted-foreground">{t(free.length === 0 ? 'admin.stories.decks.noOptions' : 'admin.stories.decks.empty')}</p>
      ) : (
        <ul aria-label={t('admin.stories.decks.list')} className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-tint">
          {decks.linked.map((deck) => (
            <li key={deck.id} className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4 md:pl-5">
              <span data-free-name="" className="min-w-0 flex-1 text-pretty type-body text-foreground">{label(deck)}</span>
              <Button variant="ghost" size="icon" disabled={busy} aria-label={t('admin.stories.decks.remove', { name: deck.name })} onClick={() => onChange(linkedIds.filter((linked) => linked !== deck.id))}>
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {isLearnable && free.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
          <Field data-disabled={busy || undefined} className="min-w-0 flex-1">
            <FieldLabel htmlFor={id}>{t('admin.stories.decks.pick')}</FieldLabel>
            <Select items={free.map((deck) => ({ value: deck.id, label: label(deck) }))} value={choice} onValueChange={(next: string | null) => setPicked(next)} disabled={busy}>
              <SelectTrigger id={id} size="sm" className="w-full">
                <SelectValue placeholder={t('admin.stories.decks.pickPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {free.map((deck) => (
                    <SelectItem key={deck.id} value={deck.id}>
                      {label(deck)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Button
            variant="outline"
            size="sm"
            disabled={busy || choice === null}
            onClick={() => {
              if (choice === null) return
              onChange([...linkedIds, choice])
              setPicked(null)
            }}
          >
            <LinkIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.decks.add')}
          </Button>
        </div>
      ) : null}
    </SectionSurface>
  )
}
