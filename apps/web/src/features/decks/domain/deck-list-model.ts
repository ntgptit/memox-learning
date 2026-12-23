import { deckDisplayName, deckLearnedPercent, deckListRows, decksOfPair, folderDeckIds, languagePairLabel, pairKey, visibleRootDecksOfPair, type DeckWithSummary, type LanguagePairRef } from '@/features/catalogue'
import type { DeckSort } from '@/features/preferences'

import { deckStudyAction, type DeckStudyActionKind } from './deck-study-action'
import { DECK_FILTERS, deckMatchesFilter, deckStudyRank, type DeckFilter } from './deck-study-group'

export interface DeckStages {
  learned: number
  late: number
  early: number
  fresh: number
}

export interface DeckNode {
  id: string
  name: string
  pairLabel: string
  termLang: string
  illustrationKey: number | null
  pairKey: string
  hidden: boolean
  cardCount: number
  newCount: number
  dueCount: number
  stages: DeckStages
  learnedPercent: number
  inProgressPercent: number
  learningCount: number
  playableCount: number
  hasOpenSession: boolean
  action: DeckStudyActionKind | null
  learned: boolean
  hasOwnCards: boolean
  isFolder?: boolean
  author: string | null
  note: string | null
  createdAt: string
  updatedAt: string
  children: DeckNode[]
}

export interface PairPlan {
  key: string
  label: string
  firstLanguageId: number
  secondLanguageId: number
  dueCount: number
  newCount: number
  hasOpenRootSession: boolean
  dueDecks: { id: string; name: string; dueCount: number }[]
  leadDeck: LeadDeck | null
  stages: DeckStages
}

export interface LeadDeck {
  id: string
  name: string
  termLang: string
}

function leadDeckOf(decks: readonly DeckWithSummary[], codes: ReadonlyMap<number, string>): LeadDeck | null {
  const [lead] = decks
    .filter((deck) => deck.summary.cardCount > 0)
    .sort((a, b) => b.summary.dueCount - a.summary.dueCount || b.summary.newCount - a.summary.newCount || b.summary.cardCount - a.summary.cardCount)
  return lead === undefined ? null : { id: lead.id, name: deckDisplayName(lead), termLang: codes.get(lead.firstLanguageId) ?? 'und' }
}

export function dueDecksOf(decks: readonly DeckNode[]): PairPlan['dueDecks'] {
  return decks.filter((deck) => !deck.hidden && deck.dueCount > 0).sort((a, b) => b.dueCount - a.dueCount).map(({ id, name, dueCount }) => ({ id, name, dueCount }))
}

export function pairNextStep(pair: Pick<PairPlan, 'dueCount' | 'newCount' | 'hasOpenRootSession'>): 'review' | 'resume' | 'learn' | null {
  if (pair.dueCount > 0) return 'review'
  if (pair.hasOpenRootSession) return 'resume'
  if (pair.newCount > 0) return 'learn'
  return null
}

export function totalsOf(pairs: readonly PairPlan[]): { dueCount: number; newCount: number } {
  return pairs.reduce((sum, pair) => ({ dueCount: sum.dueCount + pair.dueCount, newCount: sum.newCount + pair.newCount }), { dueCount: 0, newCount: 0 })
}

export function stageShares(stages: DeckStages): DeckStages {
  const total = stages.learned + stages.late + stages.early + stages.fresh
  if (total === 0) return { learned: 0, late: 0, early: 0, fresh: 0 }
  const share = (value: number) => (value * 100) / total
  return { learned: share(stages.learned), late: share(stages.late), early: share(stages.early), fresh: share(stages.fresh) }
}

export function flattenDecks(decks: readonly DeckNode[], depth = 0): { deck: DeckNode; depth: number }[] {
  return decks.flatMap((deck) => [{ deck, depth }, ...flattenDecks(deck.children, depth + 1)])
}

export interface DeckListSource {
  decks: readonly DeckWithSummary[]
  codes: ReadonlyMap<number, string>
  pairs: readonly LanguagePairRef[]
  deckIdsWithCards: ReadonlySet<string>
  openSessionIds: ReadonlySet<string>
  rootSessionPair?: LanguagePairRef | null
  rootSessionPairs?: readonly LanguagePairRef[]
}

export interface DeckListView {
  locale: string
  sort: DeckSort
  showHidden: boolean
  pair: string | null
  filter: DeckFilter
}

export interface DeckListModel {
  roots: DeckNode[]
  filterCounts: Record<DeckFilter, number>
  plans: PairPlan[]
  pairChoices: { key: string; label: string; count: number }[]
  hiddenCount: number
  rootCount: number
}

function deckInProgressPercent(summary: Pick<DeckWithSummary['summary'], 'learnedCount' | 'learningCount' | 'newCount'>): number {
  const touched = summary.learnedCount + summary.learningCount
  const total = touched + summary.newCount
  return total <= 0 ? 0 : Math.min(100, Math.round((touched * 100) / total))
}

export function isFolderNode(deck: Pick<DeckNode, 'hasOwnCards' | 'children' | 'isFolder'>): boolean {
  return deck.isFolder ?? (!deck.hasOwnCards && deck.children.length > 0)
}

function toNode(deck: DeckWithSummary, rootPair: LanguagePairRef, source: DeckListSource, children: DeckNode[], isFolder: boolean): DeckNode {
  const { summary } = deck
  const hasOpenSession = source.openSessionIds.has(deck.id)
  return {
    id: deck.id,
    name: deckDisplayName(deck),
    pairLabel: languagePairLabel(source.codes, rootPair.firstLanguageId, rootPair.secondLanguageId),
    termLang: source.codes.get(deck.firstLanguageId) ?? 'und',
    illustrationKey: deck.illustrationKey,
    pairKey: pairKey(rootPair),
    hidden: deck.isHidden,
    cardCount: summary.cardCount,
    newCount: summary.newCount,
    dueCount: summary.dueCount,
    stages: { learned: summary.learnedCount, late: summary.lateLearningCount, early: summary.earlyLearningCount, fresh: summary.newCount },
    learnedPercent: deckLearnedPercent(summary),
    inProgressPercent: deckInProgressPercent(summary),
    learningCount: summary.learningCount,
    playableCount: summary.playableCount,
    hasOpenSession,
    action: deckStudyAction(summary, hasOpenSession),
    learned: deckMatchesFilter(summary, 'learned'),
    hasOwnCards: source.deckIdsWithCards.has(deck.id),
    isFolder,
    author: deck.author,
    note: deck.note,
    createdAt: deck.createdAt,
    updatedAt: deck.updatedAt,
    children,
  }
}

export function buildDeckListModel(source: DeckListSource, view: DeckListView): DeckListModel {
  const pair = source.pairs.find((candidate) => pairKey(candidate) === view.pair) ?? null
  const scoped = decksOfPair(source.decks, pair)
  const rows = deckListRows(scoped, new Set(scoped.map((deck) => deck.id)), view.locale, {
    showHidden: view.showHidden,
    sort: view.sort,
    studyRank: (deck) => deckStudyRank(deck.summary, source.openSessionIds.has(deck.id)),
  })
  const folderIds = folderDeckIds(source.decks, source.deckIdsWithCards)
  const roots: DeckNode[] = []
  const stack: { depth: number; children: DeckNode[]; pair: LanguagePairRef }[] = []
  for (const row of rows) {
    while (stack.length > 0 && stack[stack.length - 1]!.depth >= row.depth) stack.pop()
    const rootPair = row.depth === 0 ? row.deck : stack[0]!.pair
    const children: DeckNode[] = []
    const node = toNode(row.deck, rootPair, source, children, folderIds.has(row.deck.id))
    if (row.depth === 0) roots.push(node)
    else stack[stack.length - 1]!.children.push(node)
    stack.push({ depth: row.depth, children, pair: rootPair })
  }
  const byId = new Map(scoped.map((deck) => [deck.id, deck]))
  const summaryOf = (node: DeckNode) => byId.get(node.id)!.summary
  const filterCounts = Object.fromEntries(DECK_FILTERS.map((filter) => [filter, roots.filter((node) => deckMatchesFilter(summaryOf(node), filter)).length])) as Record<DeckFilter, number>
  const rootSessionKeys = new Set((source.rootSessionPairs ?? []).map(pairKey))
  if (source.rootSessionPair != null) rootSessionKeys.add(pairKey(source.rootSessionPair))
  const plans = source.pairs.flatMap((candidate): PairPlan[] => {
    const decks = visibleRootDecksOfPair(source.decks, candidate)
    if (decks.length === 0) return []
    const key = pairKey(candidate)
    return [
      {
        key,
        label: languagePairLabel(source.codes, candidate.firstLanguageId, candidate.secondLanguageId),
        firstLanguageId: candidate.firstLanguageId,
        secondLanguageId: candidate.secondLanguageId,
        dueCount: decks.reduce((sum, deck) => sum + deck.summary.dueCount, 0),
        newCount: decks.reduce((sum, deck) => sum + deck.summary.newCount, 0),
        hasOpenRootSession: rootSessionKeys.has(key),
        dueDecks: decks
          .filter((deck) => deck.summary.dueCount > 0)
          .map((deck) => ({ id: deck.id, name: deckDisplayName(deck), dueCount: deck.summary.dueCount }))
          .sort((a, b) => b.dueCount - a.dueCount),
        leadDeck: leadDeckOf(decks, source.codes),
        stages: {
          learned: decks.reduce((sum, deck) => sum + deck.summary.learnedCount, 0),
          late: decks.reduce((sum, deck) => sum + deck.summary.lateLearningCount, 0),
          early: decks.reduce((sum, deck) => sum + deck.summary.earlyLearningCount, 0),
          fresh: decks.reduce((sum, deck) => sum + deck.summary.newCount, 0),
        },
      },
    ]
  })
  return {
    roots: roots.filter((node) => deckMatchesFilter(summaryOf(node), view.filter)),
    filterCounts,
    plans,
    pairChoices: source.pairs.map((candidate) => ({ key: pairKey(candidate), label: languagePairLabel(source.codes, candidate.firstLanguageId, candidate.secondLanguageId), count: visibleRootDecksOfPair(source.decks, candidate).length })),
    hiddenCount: source.decks.filter((deck) => deck.isHidden).length,
    rootCount: roots.length,
  }
}

const nodeSummary = (node: DeckNode) => ({ newCount: node.newCount, dueCount: node.dueCount, learnedCount: node.stages.learned, playableCount: node.playableCount })

export function filterSubDecks(children: readonly DeckNode[], filter: DeckFilter): { shown: readonly DeckNode[]; counts: Record<DeckFilter, number> } {
  const counts = Object.fromEntries(DECK_FILTERS.map((each) => [each, children.filter((child) => deckMatchesFilter(nodeSummary(child), each)).length])) as Record<DeckFilter, number>
  return { shown: filter === 'all' ? children : children.filter((child) => deckMatchesFilter(nodeSummary(child), filter)), counts }
}

export type DeckGroupKey = 'review' | 'resume' | 'learn' | 'rest'

export const DECK_GROUP_ORDER: readonly DeckGroupKey[] = ['review', 'resume', 'learn', 'rest']

export function groupDecksByStep(decks: readonly DeckNode[]): { key: DeckGroupKey; decks: DeckNode[] }[] {
  const keyOf = (deck: DeckNode): DeckGroupKey => (deck.action === 'review' ? 'review' : deck.action === 'resume' ? 'resume' : deck.action === 'learn' ? 'learn' : 'rest')
  return DECK_GROUP_ORDER.map((key) => ({ key, decks: decks.filter((deck) => keyOf(deck) === key) })).filter((group) => group.decks.length > 0)
}

export function findDeck(decks: readonly DeckNode[], id: string | null): DeckNode | null {
  if (id === null) return null
  for (const deck of decks) {
    if (deck.id === id) return deck
    const inner = findDeck(deck.children, id)
    if (inner !== null) return inner
  }
  return null
}

export function pathToDeck(decks: readonly DeckNode[], id: string): DeckNode[] | null {
  for (const deck of decks) {
    if (deck.id === id) return [deck]
    const inner = pathToDeck(deck.children, id)
    if (inner !== null) return [deck, ...inner]
  }
  return null
}
