import { FileUpIcon, PlusIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, DataTableRowMenu, SectionSurface } from '@/shared/ui'

import type { CuratedCard } from '../data/curated-decks-admin'

export interface CuratedCardListProps {
  cards: readonly CuratedCard[]
  editable: boolean
  holdsSubDecks: boolean
  busy: boolean
  selectedCardId?: string | null
  onSelectCard?: (card: CuratedCard) => void
  onAdd: () => void
  onImport: () => void
  onEdit: (card: CuratedCard) => void
  onDelete: (card: CuratedCard) => void
}

export function CuratedCardList({ cards, editable, holdsSubDecks, busy, selectedCardId, onSelectCard, onAdd, onImport, onEdit, onDelete }: CuratedCardListProps) {
  const t = useT()
  return (
    <section aria-labelledby="curated-cards" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id="curated-cards" className="type-heading text-foreground">
          {t('admin.decks.cards', { count: cards.length })}
        </h2>
        {editable ? (
          <ActionGroup className="gap-2 md:w-auto">
            <Button variant="outline" disabled={busy} onClick={onImport}>
              <FileUpIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.import.open')}
            </Button>
            <Button variant="outline" disabled={busy} onClick={onAdd}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.decks.card.add')}
            </Button>
          </ActionGroup>
        ) : null}
      </div>
      {holdsSubDecks ? <p className="text-pretty type-meta text-muted-foreground">{t('admin.decks.holdsSubsHint')}</p> : null}
      {cards.length === 0 && !holdsSubDecks ? (
        <SectionSurface surface="outlined" className="flex flex-col gap-1 px-5 py-10 text-center">
          <p className="type-body text-foreground">{t('admin.decks.card.empty')}</p>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.decks.card.emptyHint')}</p>
        </SectionSurface>
      ) : cards.length > 0 ? (
        <SectionSurface density="flush" radius="lg" className="overflow-hidden">
          <ol aria-labelledby="curated-cards" className="flex flex-col divide-y divide-border">
            {cards.map((card) => {
              const selected = selectedCardId === card.id
              const body = (
                <span className="grid min-w-0 flex-1 grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="text-pretty break-words type-label text-foreground">{card.firstText}</span>
                    {card.firstTranscription === null || card.firstTranscription === '' ? null : <span className="truncate whitespace-nowrap type-meta text-muted-foreground">{card.firstTranscription}</span>}
                  </span>
                  <span className="text-pretty break-words type-meta text-muted-foreground">{card.secondText}</span>
                </span>
              )
              return (
                <li key={card.id} data-active={selected ? '' : undefined} className={cn('flex min-w-0 items-center gap-2 pr-2 motion-safe:transition-colors', selected && 'bg-accent/60', onSelectCard === undefined && 'py-2 pl-3.5')}>
                  {onSelectCard === undefined ? (
                    <div className="min-w-0 flex-1 py-1">{body}</div>
                  ) : (
                    <Button
                      type="button"
                      variant="row"
                      size="tile"
                      onClick={() => onSelectCard(card)}
                      className="min-w-0 flex-1"
                    >
                      {body}
                    </Button>
                  )}
                  {editable ? (
                    <DataTableRowMenu label={t('admin.content.actionsOf', { name: card.firstText })} disabled={busy}>
                      <DropdownMenuItem onClick={() => onEdit(card)}>{t('admin.decks.card.edit')}</DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onClick={() => onDelete(card)}>
                        {t('admin.decks.card.delete')}
                      </DropdownMenuItem>
                    </DataTableRowMenu>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </SectionSurface>
      ) : null}
    </section>
  )
}
