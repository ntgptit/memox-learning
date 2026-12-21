import { useState } from 'react'

import { CardRepository, listBranchCardIds } from '@/features/catalogue'
import { ProgressMaintenanceRepository } from '@/features/srs'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { useCardSelection } from '../hooks/use-card-selection'
import { useDeckCards } from '../hooks/use-deck-cards'


const log = createLogger('deck-bulk-cards')

type DoneMessage = 'card.bulk.moved' | 'card.bulk.copied' | 'card.bulk.deleted' | 'card.bulk.relearned'

export function useBulkCardActions({ database, deckId, branch = false, selection, selectedIds, deckCards, visibleIds }: { database: LocalDatabase | null; deckId: string; branch?: boolean; selection: ReturnType<typeof useCardSelection>; selectedIds: string[]; deckCards: ReturnType<typeof useDeckCards>; visibleIds: string[] }) {
  const t = useT()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [transfer, setTransfer] = useState<'move' | 'copy' | null>(null)
  const [confirm, setConfirm] = useState<'relearn' | 'delete' | null>(null)

  const run = (work: (db: LocalDatabase, ids: string[]) => Promise<unknown>, done: DoneMessage, failure: string) => {
    if (database === null || selectedIds.length === 0) return
    const ids = selectedIds
    setBusy(true)
    work(database, ids)
      .then(() => {
        toast.add({ title: t(done, { count: ids.length }), type: 'success' })
        selection.stop()
      })
      .catch((error: unknown) => {
        log.error(failure, error)
        toast.add({ title: t('card.bulk.failed'), type: 'error', priority: 'high' })
      })
      .finally(() => {
        setBusy(false)
        setTransfer(null)
        setConfirm(null)
      })
  }
  const selectAll = () => {
    if (deckCards.narrowed || database === null) return selection.add(visibleIds)
    const ids = branch ? listBranchCardIds(database, deckId) : new CardRepository(database).idsByDeck(deckId)
    ids.then(selection.add, (error: unknown) => log.error('reading the card ids to select failed', error))
  }
  const toggleExcluded = (cardId: string, excluded: boolean) => {
    if (database === null) return
    new ProgressMaintenanceRepository(database).setExcluded([cardId], excluded).catch((error: unknown) => {
      log.error('excluding the card failed', error)
      toast.add({ title: t('card.bulk.failed'), type: 'error', priority: 'high' })
    })
  }
  return { run, busy, transfer, setTransfer, confirm, setConfirm, selectAll, toggleExcluded }
}
