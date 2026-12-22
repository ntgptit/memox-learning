import { isSrsBoxPosition, type SrsBoxPosition } from '@/features/srs/domain/box-position'
import { cardStage, isDue, type CardSrsState } from '@/features/srs/domain/card-state'
import {
  applyEarlyReviewAnswer,
  applyReviewAnswer,
  isWrongAnswerAction,
  DEFAULT_WRONG_ANSWER_ACTION,
  type ReviewAnswerEffect,
  type ReviewOutcome,
} from '@/features/srs/domain/review-answer'
import { orderReviewQueue, type RepeatOrder } from '@/features/srs/domain/review-queue'
import { applySingleGameAnswer, DEFAULT_SINGLE_GAME_SELECTION, singleGamePriority, type SingleGameSelection } from '@/features/srs/domain/single-game'
import { DomainError } from '@/shared/lib/errors'
import { newId } from '@/shared/lib/ids'
import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'
import { deleteCardCheckMarksBySource, deleteCardCompletedGames, deleteCheckMarksOfDeckCards, insertCardCheckMark, insertCardProgressForgotten, selectBoxAtPosition, selectCardCheckMarkBySource, selectCardOwner, selectCardProgressForAnswer, selectQueueProgressOfDecks, updateCardProgressAnswer } from './statements'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'

export const REPEAT_CHECK_MARK = 'repeat'

export type ReviewMode = 'repeat' | 'repeat_intermediate' | 'check' | 'single_game'

export interface QueueOptions {
  order: RepeatOrder
  shuffle: boolean
  random?: () => number
  selection?: SingleGameSelection
}

function queueGroup(mode: ReviewMode, state: CardSrsState, now: Date, selection: SingleGameSelection): number | null {
  if (mode === 'repeat') return isDue(state, now) ? 0 : null
  if (mode === 'repeat_intermediate') return cardStage(state) === 'learning' ? 0 : null
  if (mode === 'check') return cardStage(state) === 'learned' ? 0 : null
  return singleGamePriority(selection, state, now)
}

export class CardProgressMissingError extends DomainError {
  readonly code = 'srs.progress_missing'

  constructor(cardId: string) {
    super(`Card ${cardId} has no card_progress row locally`)
  }
}

export class SrsBoxMissingError extends DomainError {
  readonly code = 'srs.box_missing'

  constructor(position: SrsBoxPosition) {
    super(`The account has no box at position ${position} locally`)
  }
}

interface ProgressRow {
  card_id: string
  position: number | null
  review_interval_ms: number | null
  progress_percent: number | null
  wrong_answer_action: string | null
  is_excluded: number
  last_answered_at: string
  attempt_count: number
  success_count: number
}

export class ReviewRepository {
  private readonly database: SqlDatabase
  private readonly createId: () => string

  constructor(database: SqlDatabase, createId: () => string = newId) {
    this.database = database
    this.createId = createId
  }

  async dueQueue(deckIds: readonly string[], now: Date, options: QueueOptions): Promise<string[]> {
    return this.queue('repeat', deckIds, now, options)
  }

  async queue(mode: ReviewMode, deckIds: readonly string[], now: Date, options: QueueOptions): Promise<string[]> {
    if (deckIds.length === 0) return []
    const selection = options.selection ?? DEFAULT_SINGLE_GAME_SELECTION
    const ignoresMarks = mode === 'single_game' && selection === 'blitz'
    const rows = await this.database.getAll<ProgressRow>(selectQueueProgressOfDecks.sql, [jsonIds(deckIds), ignoresMarks ? 1 : 0, mode])
    const groups = new Map<number, { cardId: string; boxPosition: SrsBoxPosition }[]>()
    for (const row of rows) {
      const stored = toPosition(row.position)
      const group = queueGroup(mode, srsState(row), now, selection)
      if (group === null) continue
      groups.set(group, [...(groups.get(group) ?? []), { cardId: row.card_id, boxPosition: stored ?? 0 }])
    }
    return [...groups.keys()].sort((a, b) => a - b).flatMap((group) => orderReviewQueue(groups.get(group) ?? [], options))
  }

  async recordAnswer(
    transaction: SqlExecutor,
    answer: { ownerId: string; cardId: string; outcome: ReviewOutcome; now: Date; mode?: ReviewMode; selection?: SingleGameSelection; matchAttempt?: boolean },
  ): Promise<ReviewAnswerEffect> {
    const mode = answer.mode ?? 'repeat'
    const row = await transaction.getOptional<ProgressRow>(selectCardProgressForAnswer.sql, [answer.cardId])
    if (row === null) throw new CardProgressMissingError(answer.cardId)
    const action = row.wrong_answer_action !== null && isWrongAnswerAction(row.wrong_answer_action) ? row.wrong_answer_action : DEFAULT_WRONG_ANSWER_ACTION
    const input = { boxPosition: toPosition(row.position), attemptCount: Number(row.attempt_count), successCount: Number(row.success_count), wrongAnswerAction: action }
    if (answer.matchAttempt === true && answer.outcome === 'wrong' && (mode === 'repeat_intermediate' || mode === 'check')) {
      return { boxPosition: input.boxPosition ?? 0, attemptCount: input.attemptCount, successCount: input.successCount, lastAnsweredAt: row.last_answered_at, clearGameProgress: false, clearModeCheckMark: false }
    }
    const effect =
      mode === 'repeat_intermediate'
        ? applyEarlyReviewAnswer({ ...input, lastAnsweredAt: row.last_answered_at }, answer.outcome, answer.now)
        : mode === 'single_game'
          ? applySingleGameAnswer(answer.selection ?? DEFAULT_SINGLE_GAME_SELECTION, input, answer.outcome, answer.now, {
              isDue: isDue(srsState(row), answer.now),
              lastAnsweredAt: row.last_answered_at,
            })
          : applyReviewAnswer(input, answer.outcome, answer.now)

    const keepsProgress = answer.matchAttempt === true && mode === 'repeat' && answer.outcome === 'wrong'
    const box = await transaction.getOptional<{ id: string }>(selectBoxAtPosition.sql, [effect.boxPosition])
    if (box === null) throw new SrsBoxMissingError(effect.boxPosition)
    await transaction.execute(
      updateCardProgressAnswer.sql,
      [box.id, effect.attemptCount, effect.successCount, effect.lastAnsweredAt, answer.now.toISOString(), answer.cardId],
    )
    if (keepsProgress) return effect
    if (effect.clearGameProgress) await transaction.execute(deleteCardCompletedGames.sql, [answer.cardId])

    if (effect.clearModeCheckMark) {
      await transaction.execute(deleteCardCheckMarksBySource.sql, [answer.cardId, mode])
    } else {
      const mark = await transaction.getOptional<{ id: string }>(selectCardCheckMarkBySource.sql, [answer.cardId, mode])
      if (mark === null) {
        const timestamp = answer.now.toISOString()
        await transaction.execute(
          insertCardCheckMark.sql,
          [this.createId(), answer.ownerId, answer.cardId, mode, timestamp, timestamp],
        )
      }
    }
    return effect
  }

  async startNewRound(deckIds: readonly string[], mode: ReviewMode = 'repeat'): Promise<void> {
    if (deckIds.length === 0) return
    await this.database.execute(deleteCheckMarksOfDeckCards.sql, [mode, jsonIds(deckIds)])
  }
}

export async function forgetCardProgress(transaction: SqlExecutor, forget: { cardId: string; now: Date }): Promise<void> {
  const row = await transaction.getOptional<ProgressRow>(selectCardProgressForAnswer.sql, [forget.cardId])
  const owner = row === null ? await transaction.getOptional<{ owner_id: string }>(selectCardOwner.sql, [forget.cardId]) : null
  if (row === null && owner === null) throw new CardProgressMissingError(forget.cardId)
  const effect = applyReviewAnswer(
    { boxPosition: toPosition(row?.position ?? null), attemptCount: Number(row?.attempt_count ?? 0), successCount: Number(row?.success_count ?? 0), wrongAnswerAction: DEFAULT_WRONG_ANSWER_ACTION },
    'forgot',
    forget.now,
  )
  const box = await transaction.getOptional<{ id: string }>(selectBoxAtPosition.sql, [effect.boxPosition])
  if (box === null) throw new SrsBoxMissingError(effect.boxPosition)
  const timestamp = forget.now.toISOString()
  if (owner === null) await transaction.execute(updateCardProgressAnswer.sql, [box.id, effect.attemptCount, effect.successCount, effect.lastAnsweredAt, timestamp, forget.cardId])
  else await transaction.execute(insertCardProgressForgotten.sql, [forget.cardId, owner.owner_id, box.id, effect.attemptCount, effect.successCount, effect.lastAnsweredAt, timestamp])
  await transaction.execute(deleteCardCompletedGames.sql, [forget.cardId])
}

function srsState(row: ProgressRow): CardSrsState {
  return {
    isExcluded: Number(row.is_excluded) === 1,
    boxPosition: toPosition(row.position),
    reviewIntervalMs: Number(row.review_interval_ms ?? 0),
    progressPercent: Number(row.progress_percent ?? 0),
    lastAnsweredAt: row.last_answered_at,
  }
}

function toPosition(value: number | null): SrsBoxPosition | null {
  if (value === null) return null
  const position = Number(value)
  return isSrsBoxPosition(position) ? position : null
}
