import { SRS_MAX_LEARNING_POSITION, type SrsLearningPosition } from '@/features/srs/domain/box-position'
import { validateIntervals, type IntervalIssue } from '@/features/srs/domain/box-intervals'
import { isWrongAnswerAction, type WrongAnswerAction } from '@/features/srs/domain/review-answer'
import { DomainError } from '@/shared/lib/errors'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { selectBoxSettings, updateSrsBoxInterval, updateSrsBoxesWrongAnswerAction } from './statements'

export class InvalidIntervalsError extends DomainError {
  readonly code = 'srs.invalid_intervals'
  readonly issues: Partial<Record<SrsLearningPosition, IntervalIssue>>

  constructor(issues: Partial<Record<SrsLearningPosition, IntervalIssue>>) {
    super(`Invalid review intervals: ${JSON.stringify(issues)}`)
    this.issues = issues
  }
}

export interface SrsSettings {
  intervals: Record<SrsLearningPosition, number>
  wrongAnswerAction: WrongAnswerAction | null
}

export class SrsSettingsRepository {
  private readonly database: SqlDatabase
  private readonly clock: () => Date

  constructor(database: SqlDatabase, clock: () => Date = () => new Date()) {
    this.database = database
    this.clock = clock
  }

  async load(): Promise<SrsSettings | null> {
    const rows = await this.database.getAll<{ position: number; review_interval_ms: number; wrong_answer_action: string }>(
      selectBoxSettings.sql,
    )
    const intervals: Partial<Record<SrsLearningPosition, number>> = {}
    for (const row of rows) {
      const position = Number(row.position)
      if (position >= 1 && position <= SRS_MAX_LEARNING_POSITION) intervals[position as SrsLearningPosition] = Number(row.review_interval_ms)
    }
    if (Object.keys(intervals).length !== SRS_MAX_LEARNING_POSITION) return null
    const actions = new Set(rows.map((row) => row.wrong_answer_action))
    const [only] = actions
    return {
      intervals: intervals as Record<SrsLearningPosition, number>,
      wrongAnswerAction: actions.size === 1 && only !== undefined && isWrongAnswerAction(only) ? only : null,
    }
  }

  async saveIntervals(intervals: Readonly<Record<SrsLearningPosition, number>>): Promise<void> {
    const issues = validateIntervals(intervals)
    if (Object.keys(issues).length > 0) throw new InvalidIntervalsError(issues)
    const now = this.clock().toISOString()
    await this.database.writeTransaction(async (transaction) => {
      for (let position = 1; position <= SRS_MAX_LEARNING_POSITION; position += 1) {
        await transaction.execute(updateSrsBoxInterval.sql, [
          intervals[position as SrsLearningPosition],
          now,
          position,
          intervals[position as SrsLearningPosition],
        ])
      }
    })
  }

  async saveWrongAnswerAction(action: WrongAnswerAction): Promise<void> {
    await this.database.execute(updateSrsBoxesWrongAnswerAction.sql, [
      action,
      this.clock().toISOString(),
      action,
    ])
  }
}
