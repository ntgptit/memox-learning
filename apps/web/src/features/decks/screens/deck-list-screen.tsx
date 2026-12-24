import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { deckCopyTargets, useDeckList } from '@/features/catalogue'
import { useOpenRootSessionPairs, useOpenSessionDeckIds } from '@/features/study'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { buildDeckListModel, type DeckNode } from '../domain/deck-list-model'
import type { DeckFilter } from '../domain/deck-study-group'
import { useDeckCoverTerms } from '../hooks/use-deck-cover-terms'
import { useDeckOperations } from '../hooks/use-deck-operations'
import { DeckListView } from '../ui/deck-list-view'
import { DeckSelectionDialogs } from '../ui/deck-selection-dialogs'

import { deckLanguageNames } from './deck-language-names'
import { DeckTileMenu } from './deck-tile-menu'
import { libraryPlan } from './library-plan'
import { useDeckListSelection } from './use-deck-list-selection'
import { useDeckListSort } from './use-deck-list-sort'

const NO_DECKS: readonly DeckNode[] = []
const NO_COUNTS: Readonly<Record<DeckFilter, number>> = { all: 0, due: 0, new: 0, learned: 0 }
const NO_TERMS: ReadonlyMap<string, readonly string[]> = new Map()
const NO_LEAD: readonly string[] = []

export function DeckListScreen() {
  const { locale } = useIntl()
  const database = useLocalDatabase()
  const list = useDeckList(database)
  const openSessionIds = useOpenSessionDeckIds(database)
  const openRootPairs = useOpenRootSessionPairs(database)
  const [pair, setPair] = useState<string | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const [stateFilter, setStateFilter] = useState<DeckFilter>('all')
  const { sort, changeSort } = useDeckListSort(database)

  const model = useMemo(() => {
    if (list.status !== 'ready' || openSessionIds === null || openRootPairs === null) return null
    const { decks, languages, pairs, deckIdsWithCards } = list.data
    const codes = new Map(languages.map((language) => [Number(language.id), language.code]))
    const source = { decks, codes, pairs, deckIdsWithCards: new Set(deckIdsWithCards), openSessionIds, rootSessionPairs: openRootPairs }
    return buildDeckListModel(source, { locale, sort, showHidden, pair, filter: stateFilter })
  }, [list, openSessionIds, openRootPairs, locale, sort, showHidden, pair, stateFilter])

  const plan = useMemo(() => libraryPlan(model?.plans ?? [], pair), [model, pair])
  const lead = plan.leadDeck
  const leadIds = useMemo(() => (lead === null ? NO_LEAD : [lead.id]), [lead])
  const leadTerms = useDeckCoverTerms(database, leadIds)
  const stageCard = lead === null ? null : { word: leadTerms.get(lead.id)?.[0] ?? '', lang: lead.termLang, deck: lead.name }
  const operations = useDeckOperations(database)
  const { selection, dialogs } = useDeckListSelection(database, model?.roots ?? NO_DECKS)
  const renderMenu = (node: DeckNode) => {
    if (list.status !== 'ready') return null
    const { decks, languages, deckIdsWithCards } = list.data
    const deck = decks.find((candidate) => candidate.id === node.id)
    if (deck === undefined) return null
    const names = deckLanguageNames(languages, deck, locale)
    return (
      <DeckTileMenu
        database={database}
        deck={node}
        operations={operations}
        copyTargets={deckCopyTargets(deck, decks, new Set(deckIdsWithCards))}
        languageNames={{ first: names.first, second: names.second }}
      />
    )
  }

  return (
    <>
      <DeckListView
        status={list.status === 'error' ? 'error' : model === null ? 'loading' : 'ready'}
        onRetry={() => window.location.reload()}
        decks={model?.roots ?? []}
        rootCount={model?.rootCount ?? 0}
        pairChoices={model?.pairChoices ?? []}
        pair={pair}
        onPairChange={setPair}
        sort={sort}
        onSortChange={changeSort}
        hiddenCount={model?.hiddenCount ?? 0}
        showHidden={showHidden}
        onShowHiddenChange={setShowHidden}
        plan={plan}
        coverTerms={NO_TERMS}
        stageCard={stageCard}
        renderMenu={renderMenu}
        selection={selection}
        stateFilter={stateFilter}
        onStateFilterChange={setStateFilter}
        filterCounts={model?.filterCounts ?? NO_COUNTS}
      />
      <DeckSelectionDialogs {...dialogs} />
    </>
  )
}
