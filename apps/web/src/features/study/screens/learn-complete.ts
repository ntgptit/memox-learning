import { msToDays, SRS_NEW_POSITION, SrsSettingsRepository } from '@/features/srs'
import type { RouteTarget } from '@/shared/hooks/use-href'
import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import type { useT } from '@/shared/hooks/use-t'
import { MS_PER_DAY } from '@/shared/lib/dates'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { LEARN_SUMMARY_TABLES, readLearnSummary, type LearnSummary } from '../data/learn-summary'
import type { RoundStreak } from '../hooks/use-round-streak'
import type { SessionCard } from '../domain/session-card'
import type { LearningScope, NewLearningState } from '../domain/session-state'
import type { AttentionCard } from '../ui/session-complete'
import type { SessionContent } from '../ui/session-view'

export function useLearnLeft(database: (SqlDatabase & TableChangeSource) | null, scope: LearningScope): LearnSummary | null {
  const left = useLiveRead(database, (db) => readLearnSummary(db, scope), LEARN_SUMMARY_TABLES, undefined, scope)
  return left.status === 'ready' ? left.data : null
}

const SRS_BOX_TABLES = ['srs_boxes'] as const
const FIRST_LEARNING_BOX = 1
const DEFAULT_FIRST_REVIEW_MS = MS_PER_DAY

export function useFirstReviewMs(database: (SqlDatabase & TableChangeSource) | null): number | null {
  const read = useLiveRead(database, async (db) => (await new SrsSettingsRepository(db).load())?.intervals[FIRST_LEARNING_BOX] ?? null, SRS_BOX_TABLES)
  return read.status === 'ready' ? read.data : null
}

export function reviewTargetOf(scope: LearningScope): RouteTarget {
  if (typeof scope === 'string') return { to: '/decks/$deckId/review', params: { deckId: scope } }
  return { to: '/decks/review', search: { first: scope.firstLanguageId, second: scope.secondLanguageId } }
}

export interface LearnCompleteInput {
  t: ReturnType<typeof useT>
  learned: number
  minutes: number
  left: LearnSummary | null
  scope: LearningScope
  back: RouteTarget
  onContinue: () => void
  firstReviewMs: number | null
  round?: { state: NewLearningState | null; cards: ReadonlyMap<string, SessionCard>; streak: RoundStreak; clean: boolean } | undefined
}

export function learnAttention(state: NewLearningState | null, cards: ReadonlyMap<string, SessionCard>, t: ReturnType<typeof useT>): AttentionCard[] {
  if (state === null) return []
  const wrong = new Map<string, number>()
  for (const outcomes of Object.values(state.results)) {
    for (const [cardId, outcome] of Object.entries(outcomes ?? {})) if (outcome === 'wrong') wrong.set(cardId, (wrong.get(cardId) ?? 0) + 1)
  }
  return state.queue.flatMap((cardId) => {
    const card = cards.get(cardId)
    const count = wrong.get(cardId) ?? 0
    return card === undefined || count === 0 ? [] : [{ id: cardId, front: card.front, back: card.back, mark: t('study.complete.wrongTimes', { count }) }]
  })
}

export function learnCompleteContent({ t, learned, minutes, left, scope, back, onContinue, firstReviewMs, round }: LearnCompleteInput): SessionContent {
  const note = t('study.complete.note', { days: msToDays(firstReviewMs ?? DEFAULT_FIRST_REVIEW_MS) })
  const allLearned = left !== null && left.newCount === 0
  const done = { label: t('study.complete.done'), link: { label: t('study.complete.done'), ...back } }
  const continueLearning = { label: left === null ? t('study.complete.continue') : t('study.complete.continueCount', { count: left.newCount }), onClick: onContinue }
  const review = { label: t('study.complete.review', { count: left?.dueCount ?? 0 }), link: { label: t('study.complete.review', { count: left?.dueCount ?? 0 }), ...reviewTargetOf(scope) } }
  const [primary, secondary] = !allLearned ? [continueLearning, done] : left.dueCount > 0 ? [review, done] : [done, undefined]
  return {
    kind: 'complete',
    complete: {
      title: allLearned ? t('study.complete.allLearnedTitle') : t('study.complete.titleCount', { count: learned }),
      body: allLearned ? `${note} ${t('study.complete.allLearnedBody')}` : note,
      mood: { streakDays: round?.streak.days ?? null, minutes, week: round?.streak.week ?? null },
      clean: round?.clean ?? false,
      moves: (round?.state?.learned ?? []).map((id) => ({ id, from: SRS_NEW_POSITION, to: FIRST_LEARNING_BOX })),
      attention: round === undefined ? [] : learnAttention(round.state, round.cards, t),
      primary,
      secondary,
    },
  }
}
