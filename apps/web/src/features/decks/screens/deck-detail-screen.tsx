import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { DECK_DETAIL_TABLES, deckCopyTargets, readDeckDetail, type Deck, type DeckCardFilter, type DeckCardSort } from '@/features/catalogue'
import { srsBoxDistribution } from '@/features/srs'
import { discardSessionsOfDecks, useOpenSessionDeckIds, useResumableSession, useResumeSummary } from '@/features/study'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useCanSpeak } from '@/shared/hooks/use-can-speak'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { speak } from '@/shared/lib/speech'
import { createLogger } from '@/shared/logging/logger'

import { useDeckCards } from '../hooks/use-deck-cards'
import { filterSubDecks, isFolderNode, type DeckNode } from '../domain/deck-list-model'
import type { DeckFilter } from '../domain/deck-study-group'
import { useDeckNode } from '../hooks/use-deck-node'
import { useDeckOperations } from '../hooks/use-deck-operations'
import { CardSelectionDialogs } from '../ui/card-selection-dialogs'
import { DeckActionsMenu } from '../ui/deck-actions-menu'
import { DeckCardList } from '../ui/deck-card-list'
import { DeckDetailEmpty, DeckDetailHeader, DeckDetailStatus, DeckPageFrame, DeckSubDecks } from '../ui/deck-detail-view'
import { DeckListControls } from '../ui/deck-list-controls'
import { DeckMenuDialogs } from '../ui/deck-menu-dialogs'
import { SessionResumeDialog } from '../ui/session-resume-dialog'

import { deckCardRow } from './deck-card-rows'
import { deckLanguageNames } from './deck-language-names'
import { DeckTileMenu } from './deck-tile-menu'
import { useDeckCardSelection } from './use-deck-card-selection'
import { useDeckListSort } from './use-deck-list-sort'
import { useDeckMenuDialogs } from './use-deck-menu-dialogs'

export interface DeckDetailScreenProps {
  deckId: string
  filter: DeckCardFilter | null
  sort: DeckCardSort
  onViewChange: (view: { filter: DeckCardFilter | null; sort: DeckCardSort }) => void
  onDeleted: () => void
  onLearn: () => void
}

const NO_TARGETS: readonly Deck[] = []
const log = createLogger('deck-session-resume')

function useSessionResume(database: ReturnType<typeof useLocalDatabase>, deckId: string, onLearn: () => void) {
  const [isOpen, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const saved = useResumableSession(database, deckId)
  const summaryOf = useResumeSummary()
  const summary = saved.status === 'ready' && saved.data !== null ? summaryOf(saved.data) : null
  const restart = () => {
    if (database === null) return
    setPending(true)
    discardSessionsOfDecks(database, [deckId])
      .then(onLearn, (error: unknown) => log.error('dropping the saved session failed', error))
      .finally(() => setPending(false))
  }
  return {
    open: () => setOpen(true),
    dialog: { open: isOpen, onOpenChange: (next: boolean) => {
        if (!pending) setOpen(next)
      }, summary, pending, onRestart: restart },
  }
}

export function DeckDetailScreen({ deckId, filter, sort, onViewChange, onDeleted, onLearn }: DeckDetailScreenProps) {
  const t = useT()
  const { locale } = useIntl()
  const database = useLocalDatabase()
  const detail = useLiveRead(database, (db) => readDeckDetail(db, deckId), DECK_DETAIL_TABLES, undefined, deckId, `deck-detail:${deckId}`)
  const openSessionIds = useOpenSessionDeckIds(database)
  const data = detail.status === 'ready' ? detail.data : null
  const { sort: subSort, changeSort: changeSubSort } = useDeckListSort(database)
  const [subFilter, setSubFilter] = useState<DeckFilter>('all')
  const node = useDeckNode(data, openSessionIds, deckId, subSort)
  useFrameTitle(node?.name)
  const [query, setQuery] = useState('')
  const ownCards = node?.hasOwnCards ?? false
  const deckCards = useDeckCards(database, deckId, { query, filter, sort, locale, enabled: ownCards }, node !== null)
  const operations = useDeckOperations(database)
  const names = data?.deck ? deckLanguageNames(data.languages, data.deck, locale) : { first: '', second: '', pair: '' }
  const languageNames = { first: names.first, second: names.second }
  const dialogs = useDeckMenuDialogs({ database, deckId, deckName: node?.name ?? '', operations, languageNames, onDeleted })
  const termLang = node?.termLang ?? 'und'
  const canSpeak = useCanSpeak(node === null ? undefined : termLang)
  const resume = useSessionResume(database, deckId, onLearn)
  const cardSelection = useDeckCardSelection({ database, deckId, deckCards, targets: data?.moveTargets ?? NO_TARGETS })
  const rows = useMemo(() => deckCards.cards.map((card) => deckCardRow(card, deckCards.now)), [deckCards.cards, deckCards.now])
  const boxDistribution = useMemo(
    () => (ownCards && deckCards.loadedCards.length > 0 ? srsBoxDistribution(deckCards.loadedCards.map((card) => card.boxPosition ?? 0)) : undefined),
    [ownCards, deckCards.loadedCards],
  )

  if (detail.status === 'error') return <DeckDetailStatus status="error" />
  if (data === null || openSessionIds === null) return <DeckDetailStatus status="loading" />
  if (data.deck === null || node === null) return <DeckDetailStatus status="missing" />

  const withCards = new Set(data.deckIdsWithCards)
  const renderSubMenu = (child: DeckNode) => {
    const source = data.allDecks.find((candidate) => candidate.id === child.id)
    if (source === undefined) return null
    const childNames = deckLanguageNames(data.languages, source, locale)
    return (
      <DeckTileMenu
        database={database}
        deck={child}
        operations={operations}
        copyTargets={deckCopyTargets(source, data.allDecks, withCards)}
        languageNames={{ first: childNames.first, second: childNames.second }}
      />
    )
  }
  const subDecks = filterSubDecks(node.children, subFilter)
  const total = node.stages.learned + node.stages.late + node.stages.early + node.stages.fresh
  const meta = names.pair === '' ? t('deck.home.cards', { count: total }) : t('deck.home.detail.meta', { pair: names.pair, count: total })
  const changeView = onViewChange

  return (
    <DeckPageFrame>
      <DeckDetailHeader
        deck={node}
        backPath={data.deck.parentId === null ? '/decks' : `/decks/${data.deck.parentId}`}
        meta={meta}
        boxDistribution={boxDistribution}
        onResume={resume.open}
        menu={
          <DeckActionsMenu
            deckId={deckId}
            deckName={node.name}
            pair={node.pairLabel}
            illustrationKey={node.illustrationKey}
            cardCount={node.cardCount}
            isFolder={isFolderNode(node)}
            newCount={node.newCount}
            learningCount={node.learningCount}
            playableCount={node.playableCount}
            primaryLearns={node.action === 'learn' || node.action === 'resume'}
            hasOwnCards={ownCards}
            hidden={node.hidden}
            onCopy={dialogs.openCopy}
            onExportCsv={dialogs.openExport}
            onExportExcel={() => operations.exportExcel(deckId)}
            onToggleHidden={() => operations.setHidden(deckId, !node.hidden)}
            onRelearn={dialogs.askRelearn}
            onReset={dialogs.askReset}
            onDelete={dialogs.askDelete}
          />
        }
      />
      {ownCards ? (
        <DeckCardList
          deckId={deckId}
          termLang={termLang}
          totalCards={deckCards.totalCards}
          cards={rows}
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          onFilterChange={(next) => changeView({ filter: next, sort })}
          sort={sort}
          onSortChange={(next) => changeView({ filter, sort: next })}
          narrowed={deckCards.narrowed}
          onSpeak={canSpeak ? (card) => void speak(card.word, termLang) : undefined}
          onToggleExcluded={(card) => cardSelection.toggleExcluded(card.id, card.status?.kind !== 'excluded')}
          justAdded={deckCards.justAdded}
          endOfList={deckCards.endOfList}
          selection={cardSelection.selection}
        />
      ) : node.children.length > 0 ? (
        <DeckSubDecks
          decks={subDecks.shown}
          total={node.children.length}
          renderMenu={renderSubMenu}
          controls={
            node.children.length < 2 ? null : (
              <DeckListControls
                flat
                pairChoices={[]}
                pair={null}
                onPairChange={() => undefined}
                sort={subSort}
                onSortChange={changeSubSort}
                hiddenCount={0}
                showHidden={false}
                onShowHiddenChange={() => undefined}
                stateFilter={subFilter}
                onStateFilterChange={setSubFilter}
                filterCounts={subDecks.counts}
              />
            )
          }
        />
      ) : (
        <DeckDetailEmpty deckId={deckId} />
      )}
      <DeckMenuDialogs {...dialogs.view} copyTargets={data.copyTargets} />
      <CardSelectionDialogs {...cardSelection.dialogs} />
      <SessionResumeDialog deckId={deckId} {...resume.dialog} />
    </DeckPageFrame>
  )
}
