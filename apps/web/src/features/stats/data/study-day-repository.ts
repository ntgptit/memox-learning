import { studyDayKey } from '@/shared/lib/dates'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { languagePair, type AnswerKind, type DayCardStatus } from '../domain/day-card-status'
import { insertStudyDay, insertStudyDayCard, insertStudyDayPairStat, selectStudyDayCardId, selectStudyDayId, selectStudyDayPairStatId, updatePairStatLearningMs, updatePairStatRepeatingMs, updatePairStatRightCount, updatePairStatRightRepeatCount, updatePairStatWrongCount, updatePairStatWrongRepeatCount, updateStudyDayTotalMs } from './statements'

export interface DayContext {
  ownerId: string
  deviceId: string
  now: Date
  firstLanguageId: number
  secondLanguageId: number
}

export class StudyDayRepository {
  private readonly createId: () => string

  constructor(createId: () => string = newId) {
    this.createId = createId
  }

  async recordAnswer(
    transaction: SqlExecutor,
    context: DayContext,
    answer: { cardId: string; kind: AnswerKind; correct: boolean; status: Exclude<DayCardStatus, 'added'> | null },
  ): Promise<void> {
    const pairId = await this.ensurePair(transaction, context)
    const counter = answer.kind === 'learn' ? (answer.correct ? updatePairStatRightCount : updatePairStatWrongCount) : answer.correct ? updatePairStatRightRepeatCount : updatePairStatWrongRepeatCount
    await transaction.execute(counter.sql, [context.now.toISOString(), pairId])
    if (answer.status !== null) await this.markCard(transaction, context, pairId, answer.cardId, answer.status)
  }

  async markCardStatus(transaction: SqlExecutor, context: DayContext, cardId: string, status: Exclude<DayCardStatus, 'added'>): Promise<void> {
    const pairId = await this.ensurePair(transaction, context)
    await this.markCard(transaction, context, pairId, cardId, status)
  }

  async recordCardAdded(transaction: SqlExecutor, context: DayContext, cardId: string): Promise<void> {
    const pairId = await this.ensurePair(transaction, context)
    await this.markCard(transaction, context, pairId, cardId, 'added')
  }

  async addStudyTime(transaction: SqlExecutor, context: DayContext, kind: AnswerKind, ms: number): Promise<void> {
    const elapsed = wholeMs(ms)
    if (elapsed === 0) return
    const pairId = await this.ensurePair(transaction, context)
    const time = kind === 'learn' ? updatePairStatLearningMs : updatePairStatRepeatingMs
    await transaction.execute(time.sql, [elapsed, context.now.toISOString(), pairId])
  }

  async addAppTime(transaction: SqlExecutor, context: Pick<DayContext, 'ownerId' | 'deviceId' | 'now'>, ms: number): Promise<void> {
    const elapsed = wholeMs(ms)
    if (elapsed === 0) return
    const dayId = await this.ensureDay(transaction, context)
    await transaction.execute(updateStudyDayTotalMs.sql, [elapsed, context.now.toISOString(), dayId])
  }

  private async ensureDay(transaction: SqlExecutor, context: Pick<DayContext, 'ownerId' | 'deviceId' | 'now'>): Promise<string> {
    const day = studyDayKey(context.now)
    const existing = await transaction.getOptional<{ id: string }>(selectStudyDayId.sql, [day, context.deviceId])
    if (existing !== null) return existing.id
    const id = this.createId()
    const timestamp = context.now.toISOString()
    await transaction.execute(
      insertStudyDay.sql,
      [id, context.ownerId, day, context.deviceId, timestamp, timestamp],
    )
    return id
  }

  private async ensurePair(transaction: SqlExecutor, context: DayContext): Promise<string> {
    const dayId = await this.ensureDay(transaction, context)
    const { lower, higher } = languagePair(context.firstLanguageId, context.secondLanguageId)
    const existing = await transaction.getOptional<{ id: string }>(
      selectStudyDayPairStatId.sql,
      [dayId, lower, higher],
    )
    if (existing !== null) return existing.id
    const id = this.createId()
    const timestamp = context.now.toISOString()
    await transaction.execute(
      insertStudyDayPairStat.sql,
      [id, context.ownerId, dayId, lower, higher, timestamp, timestamp],
    )
    return id
  }

  private async markCard(transaction: SqlExecutor, context: DayContext, pairId: string, cardId: string, status: DayCardStatus): Promise<void> {
    const existing = await transaction.getOptional<{ id: string }>(
      selectStudyDayCardId.sql,
      [pairId, cardId, status],
    )
    if (existing !== null) return
    const timestamp = context.now.toISOString()
    await transaction.execute(
      insertStudyDayCard.sql,
      [this.createId(), context.ownerId, pairId, cardId, status, timestamp, timestamp],
    )
  }
}

function wholeMs(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : 0
}
