import { deckDisplayName, deckListRows, type DeckWithSummary } from '@/features/catalogue'
import type { StudyStreak } from '@/features/stats'

import type { TodayDeck } from '../domain/today-plan'

export function todayDecksOf(decks: readonly DeckWithSummary[], locale: string): TodayDeck[] {
  return deckListRows(decks, new Set(), locale)
    .filter((row) => row.depth === 0)
    .map(({ deck }) => ({
      id: deck.id,
      name: deckDisplayName(deck),
      firstLanguageId: deck.firstLanguageId,
      secondLanguageId: deck.secondLanguageId,
      dueCount: deck.summary.dueCount,
      newCount: deck.summary.newCount,
    }))
}

export type TodayStreakNote = { kind: 'none' } | { kind: 'keep' } | { kind: 'restart' } | { kind: 'best'; longest: number; range: { from: string; to: string } }

export function todayStreakNote(streak: StudyStreak): TodayStreakNote {
  if (streak.longest === 0) return { kind: 'none' }
  if (!streak.studiedToday) return streak.current > 0 ? { kind: 'keep' } : { kind: 'restart' }
  return streak.longestRange === null ? { kind: 'none' } : { kind: 'best', longest: streak.longest, range: streak.longestRange }
}
