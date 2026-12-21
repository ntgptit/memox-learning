import { cardStage, dueAt, isDue, isLateLearningPosition, type CardSrsState } from '@/features/srs'

import { childrenByParent, parentCycleRoots } from './deck-tree'

export interface DeckForSummary {
  id: string
  parentId: string | null
  isHidden: boolean
}

export interface CardForSummary {
  id: string
  deckId: string
  createdAt: string
  state: CardSrsState
}

export interface DeckSummary {
  cardCount: number
  newCount: number
  dueCount: number
  learnedCount: number
  progressPercent: number
  subDeckCount: number
  learningCount: number
  playableCount: number
  earlyLearningCount: number
  lateLearningCount: number
  coverCardId: string | null
}

export function deckLearnedPercent(summary: Pick<DeckSummary, 'learnedCount' | 'learningCount' | 'newCount'>): number {
  const total = summary.learnedCount + summary.learningCount + summary.newCount
  return total === 0 ? 0 : Math.round((summary.learnedCount * 100) / total)
}

interface CoverCandidate {
  id: string
  key: number
}

function earlier(current: CoverCandidate | null, candidate: CoverCandidate | null): CoverCandidate | null {
  if (candidate === null) return current
  if (current === null) return candidate
  if (candidate.key !== current.key) return candidate.key < current.key ? candidate : current
  return candidate.id < current.id ? candidate : current
}

function timeKey(iso: string): number {
  const time = new Date(iso).getTime()
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time
}

interface Totals {
  cardCount: number
  newCount: number
  dueCount: number
  learnedCount: number
  progressSum: number
  progressCards: number
  learningCount: number
  playableCount: number
  lateLearningCount: number
  dueCover: CoverCandidate | null
  newCover: CoverCandidate | null
  anyCover: CoverCandidate | null
}

function emptyTotals(): Totals {
  return {
    cardCount: 0,
    newCount: 0,
    dueCount: 0,
    learnedCount: 0,
    progressSum: 0,
    progressCards: 0,
    learningCount: 0,
    playableCount: 0,
    lateLearningCount: 0,
    dueCover: null,
    newCover: null,
    anyCover: null,
  }
}

function coverOf(totals: Totals): string | null {
  if (totals.dueCount > 0 && totals.dueCover !== null) return totals.dueCover.id
  if (totals.newCount > 0 && totals.newCover !== null) return totals.newCover.id
  return totals.anyCover?.id ?? null
}

export function summarizeDecks(decks: readonly DeckForSummary[], cards: readonly CardForSummary[], now: Date): Map<string, DeckSummary> {
  const own = new Map<string, Totals>()
  for (const card of cards) {
    const totals = own.get(card.deckId) ?? emptyTotals()
    totals.cardCount += 1
    const stage = cardStage(card.state)
    if (stage !== 'excluded') {
      totals.progressSum += stage === 'unboxed' ? 0 : card.state.progressPercent
      totals.progressCards += 1
    }
    const created = { id: card.id, key: timeKey(card.createdAt) }
    if (stage === 'new') {
      totals.newCount += 1
      totals.newCover = earlier(totals.newCover, created)
    }
    if (stage === 'learning') {
      totals.learningCount += 1
      if (card.state.boxPosition !== null && isLateLearningPosition(card.state.boxPosition)) totals.lateLearningCount += 1
    }
    if (stage !== 'excluded') {
      totals.playableCount += 1
      totals.anyCover = earlier(totals.anyCover, created)
    }
    if (stage === 'learned') totals.learnedCount += 1
    if (isDue(card.state, now)) {
      totals.dueCount += 1
      totals.dueCover = earlier(totals.dueCover, { id: card.id, key: dueAt(card.state)?.getTime() ?? Number.POSITIVE_INFINITY })
    }
    own.set(card.deckId, totals)
  }

  const children = childrenByParent(decks)
  const result = new Map<string, DeckSummary>()
  const memo = new Map<string, Totals>()
  const visiting = new Set<string>()

  function total(deck: DeckForSummary): Totals {
    const cached = memo.get(deck.id)
    if (cached !== undefined) return cached
    const sum = { ...(own.get(deck.id) ?? emptyTotals()) }
    if (visiting.has(deck.id)) return sum
    visiting.add(deck.id)
    for (const child of children.get(deck.id) ?? []) {
      const childTotals = total(child)
      if (child.isHidden) continue
      sum.cardCount += childTotals.cardCount
      sum.newCount += childTotals.newCount
      sum.dueCount += childTotals.dueCount
      sum.learnedCount += childTotals.learnedCount
      sum.progressSum += childTotals.progressSum
      sum.progressCards += childTotals.progressCards
      sum.learningCount += childTotals.learningCount
      sum.playableCount += childTotals.playableCount
      sum.lateLearningCount += childTotals.lateLearningCount
      sum.dueCover = earlier(sum.dueCover, childTotals.dueCover)
      sum.newCover = earlier(sum.newCover, childTotals.newCover)
      sum.anyCover = earlier(sum.anyCover, childTotals.anyCover)
    }
    visiting.delete(deck.id)
    result.set(deck.id, {
      cardCount: sum.cardCount,
      newCount: sum.newCount,
      dueCount: sum.dueCount,
      learnedCount: sum.learnedCount,
      progressPercent: sum.progressCards === 0 ? 0 : Math.round(sum.progressSum / sum.progressCards),
      subDeckCount: (children.get(deck.id) ?? []).filter((child) => !child.isHidden).length,
      learningCount: sum.learningCount,
      playableCount: sum.playableCount,
      earlyLearningCount: sum.learningCount - sum.lateLearningCount,
      lateLearningCount: sum.lateLearningCount,
      coverCardId: coverOf(sum),
    })
    memo.set(deck.id, sum)
    return sum
  }

  for (const deck of decks) total(deck)

  for (const [id, root] of parentCycleRoots(decks)) {
    const shared = result.get(root)
    if (id === root || shared === undefined) continue
    result.set(id, { ...shared, subDeckCount: (children.get(id) ?? []).filter((child) => !child.isHidden).length })
  }
  return result
}
