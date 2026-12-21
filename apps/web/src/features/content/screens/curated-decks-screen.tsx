import { useState } from 'react'

import { useAdminTable } from '@/shared/hooks/use-admin-table'
import { useT } from '@/shared/hooks/use-t'
import { createLogger } from '@/shared/logging/logger'

import { useTableFile } from '@/infrastructure/spreadsheet/use-table-file'

import { importCuratedTree, saveCuratedDeck } from '../data/curated-decks-admin'
import { listCuratedRootsPage } from '../data/curated-roots-admin'
import type { DeckDraft } from '../domain/curated-deck'
import { DECKS_TABLE } from '../domain/curated-table'
import { useContentRun } from '../hooks/use-content-run'
import { CuratedDeckFormDialog } from '../ui/curated-deck-form-dialog'
import { CuratedDecksView } from '../ui/curated-decks-view'
import { CuratedTreeImportDialog, type CuratedTreeImportDialogProps, type TreeImportChoice } from '../ui/curated-tree-import-dialog'

import { useCuratedReferences } from './use-curated-references'
import { withClient } from './with-client'

const log = createLogger('admin-curated-decks')
const readRoots = withClient(listCuratedRootsPage)

function TreeImportModal(props: Omit<CuratedTreeImportDialogProps, 'fileName' | 'rows' | 'readFailed' | 'onFile'>) {
  const { fileName, rows, readFailed, read } = useTableFile()
  return <CuratedTreeImportDialog {...props} fileName={fileName} rows={rows} readFailed={readFailed} onFile={read} />
}

export function CuratedDecksScreen({ onOpen }: { onOpen: (deckId: string) => void }) {
  const t = useT()
  const table = useAdminTable(DECKS_TABLE, readRoots, log)
  const refs = useCuratedReferences()
  const [open, setOpen] = useState<'create' | 'importTree' | null>(null)
  const close = () => setOpen(null)
  const { busy, run } = useContentRun(table.reload, () => t('admin.content.failed'))
  const tree = useContentRun(table.reload, () => t('admin.treeImport.failed'))
  const create = (draft: DeckDraft) => {
    let created = ''
    void run(
      (client) => saveCuratedDeck(client, draft).then((id) => (created = id)),
      t('admin.decks.created'),
      () => {
        close()
        onOpen(created)
      },
    )
  }
  const importTree = (choice: TreeImportChoice) => {
    let top = ''
    const cards = choice.decks.reduce((sum, deck) => sum + deck.cards.length, 0)
    void tree.run(
      (client) => importCuratedTree(client, choice.decks, choice).then((id) => (top = id)),
      t('admin.treeImport.done', { decks: choice.decks.length, cards }),
      () => {
        close()
        onOpen(top)
      },
    )
  }
  return (
    <CuratedDecksView
      {...table}
      onRetry={table.reload}
      languagesOf={(row) => (refs.languages.length === 0 ? '' : `${refs.languageName(row.deck.firstLanguageId)} → ${refs.languageName(row.deck.secondLanguageId)}`)}
      canAdd={refs.languages.length >= 2}
      onAdd={() => setOpen('create')}
      onImportTree={() => setOpen('importTree')}
      dialog={
        open === 'create' ? (
          <CuratedDeckFormDialog initial={refs.blankDeck()} languages={refs.languages} sources={refs.sourcesFor(null)} tags={refs.tagsFor([])} pending={busy} onClose={close} onSubmit={create} />
        ) : open === 'importTree' ? (
          <TreeImportModal busy={tree.busy} languages={refs.languages} sources={refs.sourcesFor(null)} defaultLanguages={refs.blankDeck()} onImport={importTree} onClose={close} />
        ) : null
      }
    />
  )
}
