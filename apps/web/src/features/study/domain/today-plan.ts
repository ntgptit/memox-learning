export interface TodayDeck {
  id: string
  name: string
  firstLanguageId: number
  secondLanguageId: number
  dueCount: number
  newCount: number
}

export interface TodayAction {
  firstLanguageId: number
  secondLanguageId: number
  count: number
  isAll: boolean
}

export interface TodayPlan {
  due: TodayDeck[]
  fresh: TodayDeck[]
  dueTotal: number
  newTotal: number
  review: TodayAction | null
  learn: TodayAction | null
}

const pairOf = (deck: TodayDeck) => `${deck.firstLanguageId}-${deck.secondLanguageId}`

function wholeAction(decks: readonly TodayDeck[], countOf: (deck: TodayDeck) => number): TodayAction | null {
  const byPair = new Map<string, { first: TodayDeck; count: number }>()
  for (const deck of decks) {
    const count = countOf(deck)
    if (count === 0) continue
    const entry = byPair.get(pairOf(deck)) ?? { first: deck, count: 0 }
    entry.count += count
    byPair.set(pairOf(deck), entry)
  }
  const best = [...byPair.values()].reduce<{ first: TodayDeck; count: number } | null>((leading, entry) => (leading === null || entry.count > leading.count ? entry : leading), null)
  return best === null ? null : { firstLanguageId: best.first.firstLanguageId, secondLanguageId: best.first.secondLanguageId, count: best.count, isAll: byPair.size === 1 }
}

export function todayPlan(decks: readonly TodayDeck[]): TodayPlan {
  const due = decks.filter((deck) => deck.dueCount > 0).sort((a, b) => b.dueCount - a.dueCount)
  const fresh = decks.filter((deck) => deck.newCount > 0).sort((a, b) => b.newCount - a.newCount)
  return {
    due,
    fresh,
    dueTotal: due.reduce((sum, deck) => sum + deck.dueCount, 0),
    newTotal: fresh.reduce((sum, deck) => sum + deck.newCount, 0),
    review: wholeAction(decks, (deck) => deck.dueCount),
    learn: wholeAction(decks, (deck) => deck.newCount),
  }
}
