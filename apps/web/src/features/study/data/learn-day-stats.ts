import { StudyDayRepository } from '@/features/stats'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { CountedAnswer } from '../domain/new-learning-session'
import { selectCardWasTouchedToday } from './statements'

export interface LearnDayContext {
  deviceId: string
  firstLanguageId: number
  secondLanguageId: number
}

export async function recordLearnAnswer(
  transaction: SqlExecutor,
  options: { ownerId: string; now: Date; context: LearnDayContext; answer: CountedAnswer },
  days: StudyDayRepository = new StudyDayRepository(),
): Promise<void> {
  const { ownerId, now, context, answer } = options
  await days.recordAnswer(
    transaction,
    { ownerId, deviceId: context.deviceId, now, firstLanguageId: context.firstLanguageId, secondLanguageId: context.secondLanguageId },
    { cardId: answer.cardId, kind: 'learn', correct: answer.correct, status: (await hasStarted(transaction, answer.cardId)) ? 'learning' : null },
  )
}

async function hasStarted(transaction: SqlExecutor, cardId: string): Promise<boolean> {
  const row = await transaction.getOptional<{ started: number }>(
    selectCardWasTouchedToday.sql,
    [cardId],
  )
  return Number(row?.started ?? 0) === 1
}

export async function recordLearnCardPassed(
  transaction: SqlExecutor,
  options: { ownerId: string; now: Date; context: LearnDayContext; cardId: string },
  days: StudyDayRepository = new StudyDayRepository(),
): Promise<void> {
  const { ownerId, now, context, cardId } = options
  if (!(await hasStarted(transaction, cardId))) return
  await days.markCardStatus(
    transaction,
    { ownerId, deviceId: context.deviceId, now, firstLanguageId: context.firstLanguageId, secondLanguageId: context.secondLanguageId },
    cardId,
    'learning',
  )
}
