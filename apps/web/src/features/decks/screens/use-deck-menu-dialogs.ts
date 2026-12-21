import { useState } from 'react'

import { useAuth } from '@/features/auth'
import { CardRepository, copyDeckTree, DeckRepository } from '@/features/catalogue'
import type { ExportColumn } from '@/features/import'
import { ProgressMaintenanceRepository } from '@/features/srs'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { exportDeckCsv } from '../hooks/export-deck-csv'
import type { DeckOperations } from '../hooks/use-deck-operations'

const log = createLogger('deck-page-dialogs')

export type DeckMenuDialog = { kind: 'delete'; deckCount: number; cardCount: number } | { kind: 'reset' } | { kind: 'relearn'; count: number } | { kind: 'copy' } | { kind: 'export' } | null

export interface UseDeckMenuDialogsOptions {
  database: LocalDatabase | null
  deckId: string
  deckName: string
  operations: DeckOperations
  onDeleted: () => void
  languageNames?: { first: string; second: string }
}

export function useDeckMenuDialogs({ database, deckId, deckName, operations, onDeleted, languageNames = { first: '', second: '' } }: UseDeckMenuDialogsOptions) {
  const t = useT()
  const toast = useToast()
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const [dialog, setDialog] = useState<DeckMenuDialog>(null)
  const [pending, setPending] = useState(false)
  const close = () => setDialog(null)
  const failed = (message: string, error: unknown, title: Parameters<typeof t>[0]) => {
    log.error(message, error)
    toast.add({ title: t(title), type: 'error', priority: 'high' })
  }
  const run = (work: () => Promise<void>) => {
    setPending(true)
    work().finally(() => {
      setPending(false)
      setDialog(null)
    })
  }

  const askDelete = () => {
    void operations.deletionImpact(deckId).then((impact) => {
      if (impact !== null) setDialog({ kind: 'delete', ...impact })
    })
  }
  const askRelearn = () => {
    if (database === null) return
    new DeckRepository(database)
      .subtreeIds(deckId)
      .then((ids) => new ProgressMaintenanceRepository(database).startedCardCount(ids))
      .then(
        (count) => (count === 0 ? toast.add({ title: t('deck.relearn.none'), type: 'info' }) : setDialog({ kind: 'relearn', count })),
        (error: unknown) => failed('reading what learning again would reset failed', error, 'deck.select.failed'),
      )
  }

  const confirmDelete = () =>
    run(async () => {
      if (await operations.remove(deckId)) onDeleted()
    })
  const confirmReset = () =>
    run(async () => {
      operations.resetStatistics(deckId)
    })
  const confirmRelearn = () =>
    run(async () => {
      if (database === null) return
      try {
        const ids = await new DeckRepository(database).subtreeIds(deckId)
        const count = await new ProgressMaintenanceRepository(database).relearnDeck(ids)
        toast.add({ title: t('deck.select.relearned', { count }), type: 'success' })
      } catch (error) {
        failed('learning the deck again failed', error, 'deck.select.failed')
      }
    })
  const confirmCopy = (targetParentId: string | null) =>
    run(async () => {
      if (database === null) return
      try {
        const result = await copyDeckTree(database, ownerId, deckId, targetParentId)
        toast.add({ title: t('deck.copy.done', { decks: result.deckCount, cards: result.cardCount }), type: 'success' })
      } catch (error) {
        failed('copying the deck failed', error, 'deck.copy.failed')
      }
    })
  const confirmExport = (columns: readonly ExportColumn[]) =>
    run(async () => {
      if (database === null) return
      try {
        const cards = await new CardRepository(database).listByDeck(deckId)
        exportDeckCsv({ deckName, languageNames, cards, columns }, t, (count) => toast.add({ title: t('export.csv.done', { count }), type: 'success' }))
      } catch (error) {
        failed('exporting the deck as CSV failed', error, 'card.bulk.failed')
      }
    })

  return {
    askDelete,
    askReset: () => setDialog({ kind: 'reset' }),
    askRelearn,
    openCopy: () => setDialog({ kind: 'copy' }),
    openExport: () => setDialog({ kind: 'export' }),
    view: { dialog, pending, deckName, onClose: close, onConfirmDelete: confirmDelete, onConfirmReset: confirmReset, onConfirmRelearn: confirmRelearn, onConfirmCopy: confirmCopy, onConfirmExport: confirmExport },
  }
}
