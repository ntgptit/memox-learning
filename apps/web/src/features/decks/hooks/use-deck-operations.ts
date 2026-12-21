import { useMemo } from 'react'

import { downloadDeckExcel } from '@/features/import'
import { DeckRepository } from '@/features/catalogue'
import { ProgressMaintenanceRepository } from '@/features/srs'
import { discardSessionsOfDecks } from '@/features/study'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

const log = createLogger('deck-operations')

export interface DeckDeletionImpact {
  deckCount: number
  cardCount: number
}

export function useDeckOperations(database: LocalDatabase | null) {
  const t = useT()
  const toast = useToast()

  return useMemo(() => {
    const failed = (message: string, error: unknown, key: 'settings.study.saveFailed' | 'card.bulk.failed' = 'settings.study.saveFailed') => {
      log.error(message, error)
      toast.add({ title: t(key), type: 'error', priority: 'high' })
    }
    return {
      setHidden(deckId: string, hidden: boolean): void {
        if (database === null) return
        new DeckRepository(database).setHidden(deckId, hidden).then(
          () => toast.add({ title: t(hidden ? 'deck.manage.hidden' : 'deck.manage.shown'), type: 'success' }),
          (error: unknown) => failed('hiding the deck failed', error),
        )
      },
      exportExcel(deckId: string): void {
        if (database === null) return
        downloadDeckExcel(database, deckId).then(
          (result) => toast.add({ title: t('export.excel.done', result), type: 'success' }),
          (error: unknown) => failed('exporting hierarchical Excel failed', error, 'card.bulk.failed'),
        )
      },
      async deletionImpact(deckId: string): Promise<DeckDeletionImpact | null> {
        if (database === null) return null
        try {
          return await new DeckRepository(database).deletionImpact(deckId)
        } catch (error) {
          failed('reading what a delete would remove failed', error)
          return null
        }
      },
      async remove(deckId: string): Promise<boolean> {
        if (database === null) return false
        const decks = new DeckRepository(database)
        try {
          const ids = await decks.subtreeIds(deckId)
          await decks.delete(deckId)
          await discardSessionsOfDecks(database, ids).catch((error: unknown) => log.warn('dropping the deck sessions failed', error))
          toast.add({ title: t('deck.manage.deleted'), type: 'success' })
          return true
        } catch (error) {
          failed('deleting the deck failed', error)
          return false
        }
      },
      resetStatistics(deckId: string): void {
        if (database === null) return
        new DeckRepository(database)
          .subtreeIds(deckId)
          .then((ids) => new ProgressMaintenanceRepository(database).resetStatistics(ids))
          .then(
            (count) => toast.add({ title: t('deck.manage.resetDone', { count }), type: 'success' }),
            (error: unknown) => failed('resetting statistics failed', error),
          )
      },
    }
  }, [database, t, toast])
}

export type DeckOperations = ReturnType<typeof useDeckOperations>
