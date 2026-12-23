import { useId, type ReactNode } from 'react'

import { Checkbox } from '@/components/ui/checkbox'
import { useLongPress } from '@/shared/hooks/use-long-press'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import { AppLink, DECK_COVER_TILE_CAPTION_TOP, DeckCover, DeckCoverCaption } from '@/shared/ui'

import { isFolderNode, type DeckNode } from '../domain/deck-list-model'

import type { DeckTileSelection } from './deck-tile'

const TILE = 'flex min-w-0 flex-col rounded-3xl'

export function DeckCoverTile({ deck, part, menu, selection }: { deck: DeckNode; part?: string; menu?: ReactNode; selection?: DeckTileSelection }) {
  const t = useT()
  const metaId = useId()
  const press = useLongPress(selection?.onLongPress ?? (() => undefined))
  const selecting = selection?.active === true
  const folder = isFolderNode(deck)
  const holdsDecks = folder && deck.children.length > 0
  const empty = !holdsDecks && deck.cardCount === 0
  const sizeLabel = holdsDecks ? t('deck.cover.subDecks', { count: deck.children.length }) : t('deck.home.cards', { count: deck.cardCount })
  const fresh = deck.dueCount === 0 && deck.newCount > 0 ? t('deck.cover.fresh', { count: deck.newCount }) : null
  const learned = t('deck.cover.learned', { percent: deck.learnedPercent })
  const summary = empty ? t('deck.row.empty') : fresh === null ? sizeLabel : `${sizeLabel} · ${fresh}`
  const spoken = [sizeLabel, learned, fresh].filter((each) => each !== null).join(' · ')
  const body = (
    <>
      <div {...sharedObjectProps(deckCoverTransitionName(deck.id), [`/decks/${deck.id}`])}>
        <DeckCover
          kind={folder ? 'folder' : 'deck'}
          size="tile"
          part={part}
          dueBadge={deck.dueCount > 0 ? t('deck.dueCount', { count: deck.dueCount }) : undefined}
          reserveTopRow
          illustration={{ key: deck.illustrationKey, seed: deck.id }}
        />
      </div>
      <DeckCoverCaption
        name={deck.name}
        summary={summary}
        status={deck.hidden ? t('deck.home.hidden') : undefined}
        summaryId={empty ? metaId : undefined}
        learnedLabel={empty ? undefined : learned}
        learnedPercent={deck.learnedPercent}
        inProgressPercent={deck.inProgressPercent}
        part={part}
        textClassName={menu === undefined || selecting ? undefined : 'mr-10'}
      />
      {empty ? null : (
        <span id={metaId} className="sr-only">
          {spoken}
        </span>
      )}
    </>
  )

  if (selecting) {
    return (
      <li className="relative min-w-0">
        <label data-part={part} className={cn(TILE, 'cursor-pointer', selection.checked && 'ring-2 ring-primary/40 ring-offset-8 ring-offset-background')}>
          {body}
          <span className="absolute top-6 right-7">
            <Checkbox checked={selection.checked} onCheckedChange={selection.onToggle} aria-label={t('deck.select.item', { name: deck.name })} aria-describedby={metaId} />
          </span>
        </label>
      </li>
    )
  }

  return (
    <li className="relative min-w-0">
      <AppLink
        data-part={part}
        data-main=""
        to="/decks/$deckId"
        params={{ deckId: deck.id }}
        aria-label={deck.name}
        aria-describedby={metaId}
        className={TILE}
        {...(selection === undefined ? {} : press)}
      >
        {body}
      </AppLink>
      {menu === undefined ? null : <div className={cn('absolute right-0', DECK_COVER_TILE_CAPTION_TOP)}>{menu}</div>}
    </li>
  )
}
