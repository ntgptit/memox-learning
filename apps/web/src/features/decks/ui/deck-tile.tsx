import { useId, type ReactNode } from 'react'

import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { useLongPress } from '@/shared/hooks/use-long-press'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import { AppLink, DECK_TILE_SURFACE, DeckCoverThumb } from '@/shared/ui'

import { isFolderNode, type DeckNode } from '../domain/deck-list-model'

const holdsVisibleDecks = (deck: DeckNode) => isFolderNode(deck) && deck.children.length > 0
const hasNoCards = (deck: DeckNode) => !holdsVisibleDecks(deck) && deck.cardCount === 0

export interface DeckTileSelection {
  active: boolean
  checked: boolean
  onToggle: () => void
  onLongPress: () => void
}

const FLAT_ROW = 'flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3.5'

export function DeckTile({
  deck,
  part,
  menu,
  selection,
  flat = false,
}: {
  deck: DeckNode
  terms?: readonly string[]
  part?: string
  menu?: ReactNode
  selection?: DeckTileSelection
  flat?: boolean
}) {
  const t = useT()
  const percent = deck.learnedPercent
  const metaId = useId()
  const press = useLongPress(selection?.onLongPress ?? (() => undefined))
  const selecting = selection?.active === true
  const empty = hasNoCards(deck)
  const isDue = deck.dueCount > 0
  const hasTrailingControl = selecting || menu !== undefined
  const isFolder = isFolderNode(deck)
  const sizeLabel = holdsVisibleDecks(deck)
    ? t('deck.cover.subDecks', { count: deck.children.length })
    : t('deck.home.cards', { count: deck.cardCount })

  const body = (
    <>
      <div className="shrink-0" {...sharedObjectProps(deckCoverTransitionName(deck.id), [`/decks/${deck.id}`])}>
        <DeckCoverThumb size="lg" kind={isFolder ? 'folder' : 'deck'} cardCount={deck.cardCount} part={part ? `${part}/cv` : undefined} illustration={{ key: deck.illustrationKey, seed: deck.id }} />
      </div>
      <div data-slot="deck-tile-body" className={cn('flex min-w-0 flex-1 flex-col gap-2', hasTrailingControl && (flat ? 'pr-10' : 'pr-8'))}>
        <div className="flex min-h-6 items-center justify-between gap-2">
          <p data-part={part ? `${part}/cv-t` : undefined} data-free-name="" className="min-w-0 flex-1 truncate text-foreground type-item">
            {deck.name}
          </p>
          {isDue || deck.hidden ? (
            <span className="flex shrink-0 items-center gap-1.5">
              {deck.hidden ? (
                <span data-chip="" className="inline-flex min-h-5 items-center rounded-full bg-chip px-2 text-muted-foreground type-meta">
                  {t('deck.home.hidden')}
                </span>
              ) : null}
              {isDue ? (
                <span data-chip="" data-part={part ? `${part}/cv/due` : undefined} className="inline-flex min-h-6 shrink-0 items-center gap-1.5 rounded-full bg-accent px-2.5 text-accent-foreground type-label">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                  {t('deck.dueCount', { count: deck.dueCount })}
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
        <p id={metaId} data-part={part ? `${part}/cv-s` : undefined} className="truncate text-muted-foreground type-meta">
          {empty ? (
            t('deck.row.empty')
          ) : (
            <>
              {sizeLabel}
              {' · '}
              {t('deck.cover.learned', { percent })}
              {!isDue && deck.newCount > 0 ? ` · ${t('deck.cover.fresh', { count: deck.newCount })}` : null}
            </>
          )}
        </p>
        <div className="mt-auto">
          {empty ? (
            <span aria-hidden="true" className="invisible block h-1.5 w-full" />
          ) : (
            <Progress
              data-part={part ? `${part}/cv-m` : undefined}
              value={clampPercent(percent)}
              secondaryValue={clampPercent(deck.inProgressPercent)}
              size="sm"
              aria-label={t('deck.cover.learned', { percent })}
            />
          )}
        </div>
      </div>
    </>
  )

  if (selecting) {
    return (
      <li className="relative flex h-full min-w-0 flex-col">
        <label
          data-part={part}
          className={cn(flat ? FLAT_ROW : DECK_TILE_SURFACE, 'cursor-pointer', selection.checked && (flat ? 'ring-2 ring-primary/40' : 'border-primary ring-2 ring-primary/40'))}
        >
          {body}
          <span className={flat ? 'absolute top-1/2 right-1 -translate-y-1/2' : 'absolute top-3.5 right-3.5'}>
            <Checkbox checked={selection.checked} onCheckedChange={selection.onToggle} aria-label={t('deck.select.item', { name: deck.name })} aria-describedby={metaId} />
          </span>
        </label>
      </li>
    )
  }

  return (
    <li className="relative flex h-full min-w-0 flex-col">
      <AppLink
        data-part={part}
        data-main=""
        to="/decks/$deckId"
        params={{ deckId: deck.id }}
        aria-label={deck.name}
        aria-describedby={metaId}
        className={flat ? FLAT_ROW : DECK_TILE_SURFACE}
        {...(selection === undefined ? {} : press)}
      >
        {body}
      </AppLink>
      {menu === undefined ? null : <div className={flat ? 'absolute top-1/2 right-0 -translate-y-1/2' : 'absolute top-2 right-1.5'}>{menu}</div>}
    </li>
  )
}
