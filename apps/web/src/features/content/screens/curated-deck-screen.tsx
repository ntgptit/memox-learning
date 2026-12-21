import { useState } from 'react'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { usePermission } from '@/features/auth'
import { useTableFile } from '@/infrastructure/spreadsheet/use-table-file'
import { useServerList } from '@/infrastructure/supabase/use-server-list'
import { errorCode } from '@/shared/errors/error-code'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { deleteCuratedCard, deleteCuratedDeck, importCuratedCards, listCuratedDecks, moveCuratedDeck, saveCuratedCard, saveCuratedDeck, setCuratedDeckStatus, type CuratedCard, type CuratedDeckDetail } from '../data/curated-decks-admin'
import { BLANK_CARD, deckTitle, type CardDraft, type DeckDraft, type DeckStatus } from '../domain/curated-deck'
import type { ImportCard } from '../domain/curated-import'
import { buildTree, findNode, moveTargets, pathTo } from '../domain/curated-tree'
import { useContentRun } from '../hooks/use-content-run'
import { useCuratedDeck } from '../hooks/use-curated-deck'
import { CuratedCardFormDialog, MoveDeckDialog } from '../ui/curated-card-dialogs'
import { CuratedDeckFormDialog } from '../ui/curated-deck-form-dialog'
import { CuratedDeckView } from '../ui/curated-deck-view'
import { CuratedImportDialog } from '../ui/curated-import-dialog'
import { DeleteDialog } from '../ui/curated-delete-dialog'

import { useCuratedReferences } from './use-curated-references'

type Open = { kind: 'edit' | 'addSub' | 'move' | 'import' | 'delete' } | { kind: 'card'; draft: CardDraft } | { kind: 'deleteCard'; card: CuratedCard } | null

const cardDraftOf = (card: CuratedCard): CardDraft => ({
  id: card.id,
  firstText: card.firstText,
  firstTranscription: card.firstTranscription ?? '',
  firstExample: card.firstExample ?? '',
  firstNote: card.firstNote ?? '',
  secondText: card.secondText,
  secondTranscription: card.secondTranscription ?? '',
  secondExample: card.secondExample ?? '',
  secondNote: card.secondNote ?? '',
})

const draftOf = (deck: CuratedDeckDetail): DeckDraft => ({
  id: deck.id,
  firstLanguageId: deck.firstLanguageId,
  secondLanguageId: deck.secondLanguageId,
  firstName: deck.firstName,
  secondName: deck.secondName,
  description: deck.description,
  sourceId: deck.sourceId,
  tagIds: deck.tagIds,
  parentId: deck.parentId,
})

function ImportModal({ busy, onImport, onClose }: { busy: boolean; onImport: (cards: ImportCard[]) => void; onClose: () => void }) {
  const { fileName, rows, readFailed, read } = useTableFile()
  return <CuratedImportDialog busy={busy} fileName={fileName} rows={rows} readFailed={readFailed} onFile={read} onImport={onImport} onClose={onClose} />
}

export function CuratedDeckScreen({ deckId, onLeave }: { deckId: string; onLeave: (parentId: string | null) => void }) {
  const t = useT()
  const online = useOnlineStatus()
  const isAdmin = usePermission('curated.manage')
  const { state, reload } = useCuratedDeck(deckId)
  const refs = useCuratedReferences()
  const allDecks = useServerList(listCuratedDecks)
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const refused = (error: unknown) => {
    const code = errorCode(error)
    return t(code === '42501' ? 'admin.decks.failed.forbidden' : code === '23514' ? 'admin.decks.failed.rule' : 'admin.content.failed')
  }
  const { busy, run } = useContentRun(() => {
    reload()
    allDecks.reload()
  }, refused)
  const deck = state.status === 'ready' ? state.deck : null
  useFrameTitle(deck === null ? undefined : deckTitle(deck))
  const tree = deck === null ? null : buildTree(deck.tree, deck.rootId)
  const node = deck === null || tree === null ? null : findNode(tree, deck.id)
  const path = deck === null ? [] : pathTo(deck.tree, deck.id)
  const parent = path.length >= 2 ? (path[path.length - 2] ?? null) : null
  const root = deck !== null && deck.parentId !== null ? (path[0] ?? null) : null
  const status = state.status === 'error' ? (online ? 'error' : 'offline') : state.status

  const dialogs = deck === null || open === null ? null : (() => {
    const save = (next: DeckDraft, done: string) => void run((client) => saveCuratedDeck(client, next), done, close)
    switch (open.kind) {
      case 'edit':
        return <CuratedDeckFormDialog initial={draftOf(deck)} languages={refs.languages} sources={refs.sourcesFor(deck.sourceId)} tags={refs.tagsFor(deck.tagIds)} pending={busy} onClose={close} onSubmit={(next) => save(next, t('admin.content.saved'))} />
      case 'addSub':
        return (
          <CuratedDeckFormDialog
            initial={{ ...draftOf(deck), id: null, firstName: '', secondName: '', description: '', parentId: deck.id }}
            languages={refs.languages}
            sources={refs.sourcesFor(deck.sourceId)}
            tags={refs.tagsFor([])}
            pending={busy}
            onClose={close}
            onSubmit={(next) => save(next, t('admin.decks.createdSub'))}
          />
        )
      case 'move': {
        const targets = moveTargets((allDecks.state.status === 'ready' ? allDecks.state.rows : []).filter((candidate) => candidate.status === 'draft'), deck.id)
        return (
          <MoveDeckDialog
            name={deckTitle(deck)}
            currentParentId={deck.parentId}
            targets={targets.map((target) => ({ id: target.id, label: deckTitle(target) }))}
            pending={busy}
            onClose={close}
            onSubmit={(parentId) => void run((client) => moveCuratedDeck(client, deck.id, parentId), t('admin.decks.relocated'), close)}
          />
        )
      }
      case 'import':
        return <ImportModal busy={busy} onClose={close} onImport={(cards) => void run((client) => importCuratedCards(client, deck.id, cards), t('admin.import.done', { count: cards.length }), close)} />
      case 'card':
        return <CuratedCardFormDialog key={open.draft.id ?? 'new'} initial={open.draft} pending={busy} onClose={close} onSubmit={(next) => void run((client) => saveCuratedCard(client, deck.id, next), t('admin.content.saved'), close)} />
      case 'deleteCard':
        return (
          <DeleteDialog
            title={t('admin.decks.card.deleteTitle')}
            body={t('admin.decks.card.deleteBody', { name: open.card.firstText })}
            confirm={t('admin.decks.card.delete')}
            pending={busy}
            onClose={close}
            onConfirm={() => void run((client) => deleteCuratedCard(client, deck.id, open.card.id), t('admin.decks.card.deleted'), close)}
          />
        )
      case 'delete':
        return (
          <DeleteDialog
            title={t('admin.decks.deleteTitle')}
            body={t('admin.decks.deleteTreeBody', { name: deckTitle(deck), subDecks: node?.subDeckTotal ?? 0, cards: node?.cardTotal ?? deck.cards.length })}
            confirm={t('admin.decks.delete')}
            pending={busy}
            onClose={close}
            onConfirm={() => void run((client) => deleteCuratedDeck(client, deck.id), t('admin.decks.deleted'), () => onLeave(deck.parentId))}
          />
        )
    }
  })()

  return (
    <CuratedDeckView
      status={status}
      deck={deck}
      node={node}
      parent={parent}
      root={root}
      facts={{
        languages: deck === null || refs.languages.length === 0 ? '' : `${refs.languageName(deck.firstLanguageId)} → ${refs.languageName(deck.secondLanguageId)}`,
        source: deck === null ? '' : refs.sourceName(deck.sourceId),
        tags: deck === null ? [] : refs.tagNames(deck.tagIds),
      }}
      isAdmin={isAdmin}
      busy={busy}
      onRetry={reload}
      onStep={(to: DeckStatus) => deck !== null && void run((client) => setCuratedDeckStatus(client, deck.id, to), t('admin.decks.moved', { status: t(`admin.decks.statuses.${to}`) }))}
      onEdit={() => setOpen({ kind: 'edit' })}
      onAddSub={() => setOpen({ kind: 'addSub' })}
      onMove={() => setOpen({ kind: 'move' })}
      onDelete={() => setOpen({ kind: 'delete' })}
      onAddCard={() => setOpen({ kind: 'card', draft: BLANK_CARD })}
      onImport={() => setOpen({ kind: 'import' })}
      onEditCard={(card) => setOpen({ kind: 'card', draft: cardDraftOf(card) })}
      onDeleteCard={(card) => setOpen({ kind: 'deleteCard', card })}
      dialogs={dialogs}
    />
  )
}
