import { CardRepository, type Deck } from '@/features/catalogue'
import { ProgressMaintenanceRepository } from '@/features/srs'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { useBulkCardActions } from '../hooks/use-bulk-card-actions'
import { useCardSelection } from '../hooks/use-card-selection'
import type { useDeckCards } from '../hooks/use-deck-cards'
import type { CardListSelection } from '../ui/card-selection-bar'
import type { CardSelectionDialogsProps } from '../ui/card-selection-dialogs'

export function useDeckCardSelection({
  database,
  deckId,
  deckCards,
  targets,
}: {
  database: LocalDatabase | null
  deckId: string
  deckCards: ReturnType<typeof useDeckCards>
  targets: readonly Deck[]
}): { selection: CardListSelection; dialogs: CardSelectionDialogsProps; toggleExcluded: (cardId: string, excluded: boolean) => void } {
  const state = useCardSelection()
  const visibleIds = deckCards.cards.map((card) => card.id)
  const selectedIds = [...state.selected]
  const actions = useBulkCardActions({ database, deckId, selection: state, selectedIds, deckCards, visibleIds })
  const count = selectedIds.length
  const allSelected = count > 0 && count >= deckCards.totalCards

  const selection: CardListSelection = {
    active: state.selecting,
    selected: state.selected,
    count,
    allSelected,
    busy: actions.busy,
    onStart: state.start,
    onToggle: state.toggle,
    onDone: state.stop,
    onSelectAll: actions.selectAll,
    onClear: state.clear,
    onMove: () => actions.setTransfer('move'),
    onCopy: () => actions.setTransfer('copy'),
    onHide: () => actions.run((db, ids) => new ProgressMaintenanceRepository(db).setExcluded(ids, true), 'card.bulk.hidden', 'hiding the selected cards failed'),
    onShow: () => actions.run((db, ids) => new ProgressMaintenanceRepository(db).setExcluded(ids, false), 'card.bulk.shown', 'showing the selected cards failed'),
    onRelearn: () => actions.setConfirm('relearn'),
    onDelete: () => actions.setConfirm('delete'),
  }

  const dialogs: CardSelectionDialogsProps = {
    confirm: actions.confirm,
    transfer: actions.transfer,
    count,
    targets,
    busy: actions.busy,
    onClose: () => {
      actions.setConfirm(null)
      actions.setTransfer(null)
    },
    onConfirmRelearn: () => actions.run((db, ids) => new ProgressMaintenanceRepository(db).relearn(ids), 'card.bulk.relearned', 'learning the selected cards again failed'),
    onConfirmDelete: () => actions.run((db, ids) => new CardRepository(db).deleteMany(ids), 'card.bulk.deleted', 'deleting the selected cards failed'),
    onConfirmTransfer: (targetDeckId) => {
      const copy = actions.transfer === 'copy'
      actions.run(
        (db, ids) => (copy ? new CardRepository(db).copyManyToDeck(ids, targetDeckId) : new CardRepository(db).moveManyToDeck(ids, targetDeckId)),
        copy ? 'card.bulk.copied' : 'card.bulk.moved',
        copy ? 'copying the selected cards failed' : 'moving the selected cards failed',
      )
    },
  }
  return { selection, dialogs, toggleExcluded: actions.toggleExcluded }
}
