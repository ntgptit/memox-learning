import { ProgressMaintenanceRepository } from '@/features/srs'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'

import type { DeckNode } from '../domain/deck-list-model'
import { useDeckSelection } from '../hooks/use-deck-selection'
import type { DeckListSelection } from '../ui/deck-list-view'
import type { DeckSelectionDialogsProps } from '../ui/deck-selection-dialogs'

export function useDeckListSelection(database: LocalDatabase | null, shown: readonly DeckNode[]): { selection: DeckListSelection; dialogs: DeckSelectionDialogsProps } {
  const t = useT()
  const shownIds = shown.map((deck) => deck.id)
  const state = useDeckSelection({ database, decks: shown, shownIds })
  const count = state.selectedIds.length

  const setHidden = (hidden: boolean) =>
    state.run(async (repository, ids) => {
      await repository.setHiddenMany(ids, hidden)
      return t(hidden ? 'deck.select.hidden' : 'deck.select.shown', { count: ids.length })
    })

  const selection: DeckListSelection = {
    active: state.selecting,
    selected: state.selected,
    count,
    allSelected: shownIds.length > 0 && state.allSelected,
    busy: state.busy,
    onStart: state.start,
    onToggle: state.toggle,
    onDone: state.stop,
    onSelectAll: state.selectAll,
    onClear: state.clear,
    onHide: () => setHidden(true),
    onShow: () => setHidden(false),
    onRelearn: () => state.setConfirm('relearn'),
    onDelete: state.askDelete,
  }

  const dialogs: DeckSelectionDialogsProps = {
    confirm: state.confirm,
    count,
    deleteImpact: state.deleteImpact,
    busy: state.busy,
    onClose: () => state.setConfirm(null),
    onConfirmRelearn: () =>
      state.run(async (repository, ids, db) => {
        const cards = await new ProgressMaintenanceRepository(db).relearnDeck(await repository.subtreeIdsOf(ids))
        return t('deck.select.relearned', { count: cards })
      }),
    onConfirmDelete: () =>
      state.run(async (repository, ids) => {
        await repository.deleteMany(ids)
        return t('deck.select.deleted', { count: ids.length })
      }),
  }
  return { selection, dialogs }
}
