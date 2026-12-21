import { DeckRepository, type Deck } from '@/features/catalogue'
import { readPreferences } from '@/features/preferences'
import { StudySettingsRepository, type LearningScope, type SessionCard, type SessionLanguagePair, loadSessionCards, selectDeckTreeIds } from '@/features/study'
import { StudyDayRepository, dayCardStatus } from '@/features/stats'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { isSrsBoxPosition, type SrsBoxPosition, type ReviewAnswerEffect, type ReviewOutcome, countsInLearnCounters, DEFAULT_REVIEW_GAME, type ReviewGameKind, type SingleGameSelection, ReviewRepository, type ReviewMode } from '@/features/srs'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'
import { selectBoxProgressPercents, selectCardBoxAndLanguages, selectCardBoxPositions, selectLearnedBoxWrongAction } from './statements'

export type OpenedReviewSession =
  | { kind: 'ready'; deck: Deck | null; languages: SessionLanguagePair; queue: string[]; cards: Map<string, SessionCard>; selection: SingleGameSelection; boxPositions: Map<string, SrsBoxPosition>; boxPercents: Map<number, number> }
  | { kind: 'nothingDue'; deck: Deck | null }
  | { kind: 'deckMissing' }

async function visibleTreeIds(database: SqlDatabase, deckId: string): Promise<string[]> {
  const rows = await database.getAll<{ id: string; in_hidden_sub_deck: number }>(selectDeckTreeIds.sql, [deckId])
  return rows.filter((row) => Number(row.in_hidden_sub_deck) !== 1).map((row) => row.id)
}

export async function reviewDeckIds(database: SqlDatabase, scope: LearningScope): Promise<string[]> {
  if (typeof scope === 'string') return visibleTreeIds(database, scope)
  const rootIds = await new DeckRepository(database).visibleRootIdsOfPair(scope)
  const trees = await Promise.all(rootIds.map((rootId) => visibleTreeIds(database, rootId)))
  return [...new Set(trees.flat())]
}

export async function openReviewSession(database: SqlDatabase, options: OpenReviewOptions): Promise<OpenedReviewSession> {
  const { scope } = options
  if (typeof scope !== 'string') return openQueue(database, options, null, scope)
  const deck = await new DeckRepository(database).getById(scope)
  if (deck === null) return { kind: 'deckMissing' }
  return openQueue(database, options, deck, { firstLanguageId: deck.firstLanguageId, secondLanguageId: deck.secondLanguageId })
}

interface OpenReviewOptions {
  ownerId: string
  scope: LearningScope
  now: Date
  mode?: ReviewMode
  random?: () => number
}

async function openQueue(database: SqlDatabase, options: OpenReviewOptions, deck: Deck | null, languages: SessionLanguagePair): Promise<OpenedReviewSession> {
  const settings = await new StudySettingsRepository(database).load(options.ownerId)
  const deckIds = await reviewDeckIds(database, options.scope)
  const { 'srs.repeat_order': order, 'game.single.selection_mode': selection } = await readPreferences(database)
  const queue = await new ReviewRepository(database).queue(options.mode ?? 'repeat', deckIds, options.now, {
    order,
    selection,
    shuffle: settings.shuffleCards,
    ...(options.random === undefined ? {} : { random: options.random }),
  })
  if (queue.length === 0) return { kind: 'nothingDue', deck }
  const cards = await loadSessionCards(database, queue)
  const asked = queue.filter((cardId) => cards.has(cardId))
  return { kind: 'ready', deck, languages, queue: asked, cards, selection, boxPositions: await readBoxPositions(database, asked), boxPercents: await readBoxPercents(database) }
}

export async function readLearnedBoxWrongAction(database: SqlDatabase): Promise<string | null> {
  const row = await database.getOptional<{ wrong_answer_action: string }>(selectLearnedBoxWrongAction.sql)
  return row?.wrong_answer_action ?? null
}

export async function readBoxPercents(database: SqlDatabase): Promise<Map<number, number>> {
  const rows = await database.getAll<{ position: number; progress_percent: number | null }>(selectBoxProgressPercents.sql)
  return new Map(rows.map((row) => [Number(row.position), Number(row.progress_percent ?? 0)]))
}

export async function readBoxPositions(database: SqlDatabase, cardIds: readonly string[]): Promise<Map<string, SrsBoxPosition>> {
  const result = new Map<string, SrsBoxPosition>()
  if (cardIds.length === 0) return result
  const rows = await database.getAll<{ card_id: string; position: number | null }>(selectCardBoxPositions.sql, [jsonIds(cardIds)])
  for (const row of rows) result.set(row.card_id, toPosition(row.position) ?? 0)
  return result
}

export interface ReviewAnswer {
  ownerId: string
  deviceId: string
  cardId: string
  outcome: ReviewOutcome
  now: Date
  mode?: ReviewMode
  selection?: SingleGameSelection
  game?: ReviewGameKind
  matchAttempt?: boolean
  countDay?: boolean
}

export async function startReviewRound(database: SqlDatabase, scope: LearningScope, mode: ReviewMode): Promise<void> {
  await new ReviewRepository(database).startNewRound(await reviewDeckIds(database, scope), mode)
}

function dayStatsRule(
  mode: ReviewMode,
  selection: SingleGameSelection | undefined,
  game: ReviewGameKind,
): { kind: 'learn' | 'repeat'; countsAsRepeat: boolean } {
  if (countsInLearnCounters(game)) return { kind: 'learn', countsAsRepeat: mode !== 'check' && (mode !== 'single_game' || (selection ?? 'leitner') === 'leitner') }
  if (mode === 'single_game') return { kind: 'learn', countsAsRepeat: (selection ?? 'leitner') === 'leitner' }
  return { kind: 'repeat', countsAsRepeat: mode !== 'check' }
}

export async function recordReviewAnswer(database: SqlDatabase, answer: ReviewAnswer): Promise<ReviewAnswerEffect> {
  return database.writeTransaction(async (transaction) => {
    const before = await transaction.getOptional<{ position: number | null; first_language_id: number; second_language_id: number }>(
      selectCardBoxAndLanguages.sql,
      [answer.cardId],
    )
    const effect = await new ReviewRepository(database).recordAnswer(transaction, {
      ownerId: answer.ownerId,
      cardId: answer.cardId,
      outcome: answer.outcome,
      now: answer.now,
      mode: answer.mode ?? 'repeat',
      ...(answer.selection === undefined ? {} : { selection: answer.selection }),
      ...(answer.matchAttempt === undefined ? {} : { matchAttempt: answer.matchAttempt }),
    })
    if (before !== null && answer.countDay !== false) {
      const correct = answer.outcome === 'correct'
      const rule = dayStatsRule(answer.mode ?? 'repeat', answer.selection, answer.game ?? DEFAULT_REVIEW_GAME)
      await new StudyDayRepository().recordAnswer(
        transaction,
        {
          ownerId: answer.ownerId,
          deviceId: answer.deviceId,
          now: answer.now,
          firstLanguageId: Number(before.first_language_id),
          secondLanguageId: Number(before.second_language_id),
        },
        {
          cardId: answer.cardId,
          kind: rule.kind,
          correct,
          status: dayCardStatus({ before: toPosition(before.position), after: effect.boxPosition, correct, countsAsRepeat: rule.countsAsRepeat }),
        },
      )
    }
    return effect
  })
}

export async function forgetReviewCard(database: SqlDatabase, forget: Pick<ReviewAnswer, 'ownerId' | 'cardId' | 'now' | 'mode' | 'selection'>): Promise<ReviewAnswerEffect> {
  return database.writeTransaction((transaction) =>
    new ReviewRepository(database).recordAnswer(transaction, {
      ownerId: forget.ownerId,
      cardId: forget.cardId,
      outcome: 'forgot',
      now: forget.now,
      mode: forget.mode ?? 'repeat',
      ...(forget.selection === undefined ? {} : { selection: forget.selection }),
    }),
  )
}

export async function recordReviewRetry(database: SqlDatabase, retry: Omit<ReviewAnswer, 'outcome'> & { correct: boolean }): Promise<void> {
  await database.writeTransaction(async (transaction) => {
    const before = await transaction.getOptional<{ position: number | null; first_language_id: number; second_language_id: number }>(selectCardBoxAndLanguages.sql, [retry.cardId])
    if (before === null) return
    const rule = dayStatsRule(retry.mode ?? 'repeat', retry.selection, retry.game ?? DEFAULT_REVIEW_GAME)
    const position = toPosition(before.position)
    await new StudyDayRepository().recordAnswer(
      transaction,
      {
        ownerId: retry.ownerId,
        deviceId: retry.deviceId,
        now: retry.now,
        firstLanguageId: Number(before.first_language_id),
        secondLanguageId: Number(before.second_language_id),
      },
      {
        cardId: retry.cardId,
        kind: rule.kind,
        correct: retry.correct,
        status: dayCardStatus({ before: position, after: position, correct: retry.correct, countsAsRepeat: rule.countsAsRepeat }),
      },
    )
  })
}

function toPosition(value: number | null): SrsBoxPosition | null {
  if (value === null) return null
  const position = Number(value)
  return isSrsBoxPosition(position) ? position : null
}
