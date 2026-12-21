import { useState } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { DeckRepository } from '@/features/catalogue'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

const log = createLogger('deck-selection')

export interface UseDeckSelectionOptions {
  database: LocalDatabase | null
  decks: readonly { id: string }[]
  shownIds: readonly string[]
}

export function useDeckSelection({ database, decks, shownIds }: UseDeckSelectionOptions) {
  const t = useT()
  const toast = useToast()
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  const [confirm, setConfirm] = useState<'relearn' | 'delete' | null>(null)
  const [deleteImpact, setDeleteImpact] = useState<{ deckCount: number; cardCount: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const selectedIds = decks.filter((deck) => selected.has(deck.id)).map((deck) => deck.id)

  const stop = () => {
    setSelecting(false)
    setSelected(new Set())
  }
  const start = (deckId?: string) => {
    setSelecting(true)
    setSelected(new Set(deckId === undefined ? [] : [deckId]))
  }
  const toggle = (deckId: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (!next.delete(deckId)) next.add(deckId)
      return next
    })
  const selectAll = () => setSelected(new Set([...selected, ...shownIds]))
  const clear = () => setSelected(new Set())

  const failed = (error: unknown) => {
    log.error('changing the selected decks failed', error)
    toast.add({ title: t('deck.select.failed'), type: 'error', priority: 'high' })
  }
  const run = (work: (repository: DeckRepository, ids: string[], db: LocalDatabase) => Promise<string>) => {
    if (database === null || selectedIds.length === 0) return
    setBusy(true)
    work(new DeckRepository(database), selectedIds, database)
      .then((message) => {
        toast.add({ title: message, type: 'success' })
        stop()
      })
      .catch(failed)
      .finally(() => {
        setBusy(false)
        setConfirm(null)
      })
  }
  const askDelete = () => {
    if (database === null) return
    new DeckRepository(database).deletionImpactMany(selectedIds).then((impact) => {
      setDeleteImpact(impact)
      setConfirm('delete')
    }, failed)
  }

  return {
    selecting,
    selected,
    selectedIds,
    allSelected: selectedIds.length === shownIds.length,
    busy,
    confirm,
    setConfirm,
    deleteImpact,
    start,
    stop,
    toggle,
    selectAll,
    clear,
    run,
    askDelete,
  }
}

export type DeckSelection = ReturnType<typeof useDeckSelection>
