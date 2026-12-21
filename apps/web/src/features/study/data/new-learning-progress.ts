import { isSrsBoxPosition, type SrsBoxPosition } from '@/features/srs'
import { DomainError } from '@/shared/lib/errors'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { NEW_LEARNING_STEPS, type NewLearningStep } from '../domain/new-learning-flow'
import { isReadyForBox1 } from '../domain/new-learning-promotion'
import { insertCardProgressLearned, selectLearningCard, insertCardCompletedGame, selectCardBoxPosition, selectCardCompletedGame, selectCardCompletedGameCodes, selectFirstLearningBox, selectStudyGameId, updateCardProgressLearned } from './statements'

export class StudyGameMissingError extends DomainError {
  readonly code = 'study.game_missing'

  constructor(step: NewLearningStep) {
    super(`study_games has no row for "${step}" (reference data not synced yet)`)
  }
}

export class LearningBoxMissingError extends DomainError {
  readonly code = 'study.box_missing'

  constructor() {
    super('The account has no Box 1 locally (srs_boxes not synced yet)')
  }
}

export interface GamePassed {
  ownerId: string
  cardId: string
  step: NewLearningStep
  enabledSteps: readonly NewLearningStep[]
  now: Date
}

export interface GamePassedResult {
  recorded: boolean
  promoted: boolean
}

export async function recordGamePassed(
  transaction: SqlExecutor,
  passed: GamePassed,
  createId: () => string = newId,
): Promise<GamePassedResult> {
  const timestamp = passed.now.toISOString()
  const game = await transaction.getOptional<{ id: number }>(selectStudyGameId.sql, [passed.step])
  if (game === null) throw new StudyGameMissingError(passed.step)

  const existing = await transaction.getOptional<{ id: string }>(
    selectCardCompletedGame.sql,
    [passed.cardId, game.id],
  )
  if (existing === null) {
    await transaction.execute(
      insertCardCompletedGame.sql,
      [createId(), passed.ownerId, passed.cardId, game.id, timestamp, timestamp],
    )
  }

  const promoted = await promoteIfReady(transaction, passed.cardId, passed.ownerId, passed.enabledSteps, timestamp)
  return { recorded: existing === null, promoted }
}

async function promoteIfReady(transaction: SqlExecutor, cardId: string, ownerId: string, enabledSteps: readonly NewLearningStep[], timestamp: string): Promise<boolean> {
  const progress = await transaction.getOptional<{ position: number | null }>(
    selectCardBoxPosition.sql,
    [cardId],
  )
  if (progress === null && await transaction.getOptional(selectLearningCard.sql, [cardId]) === null) return false
  const position = progress?.position == null ? 0 : Number(progress.position)
  if (!isSrsBoxPosition(position)) return false

  const completed = await transaction.getAll<{ code: string }>(
    selectCardCompletedGameCodes.sql,
    [cardId],
  )
  const steps = enabledSteps.filter((step) => NEW_LEARNING_STEPS.includes(step))
  if (!isReadyForBox1(position as SrsBoxPosition, new Set(completed.map((row) => row.code)), steps)) return false

  const box1 = await transaction.getOptional<{ id: string }>(selectFirstLearningBox.sql)
  if (box1 === null) throw new LearningBoxMissingError()
  if (progress === null) await transaction.execute(insertCardProgressLearned.sql, [cardId, ownerId, box1.id, timestamp])
  else await transaction.execute(updateCardProgressLearned.sql, [box1.id, timestamp, timestamp, cardId])
  return true
}
