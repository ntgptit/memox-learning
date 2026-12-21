import { DomainError } from '@/shared/lib/errors'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { DEFAULT_LEARNING_WINDOW_SIZE, isLearningWindowSize, type LearningWindowSize } from '../domain/learning-window'
import { NEW_LEARNING_STEPS, isNewLearningStep, type NewLearningStep } from '../domain/new-learning-flow'
import { countOtherEnabledGames, selectStudyGameSettingByCode, selectStudyGameSettings, selectStudySettings, selectStudySettingsId, updateStudyGameEnabled, updateStudySettingsShuffle, updateStudySettingsWindowSize } from './statements'

export interface StudySettings {
  shuffleCards: boolean
  windowSize: LearningWindowSize
  enabledSteps: NewLearningStep[]
}

export const DEFAULT_STUDY_SETTINGS: StudySettings = {
  shuffleCards: true,
  windowSize: DEFAULT_LEARNING_WINDOW_SIZE,
  enabledSteps: [...NEW_LEARNING_STEPS],
}

export class InvalidWindowSizeError extends DomainError {
  readonly code = 'settings.invalid_window_size'

  constructor(size: number) {
    super(`Window size ${size} is not one of 5, 10, 15, 20`)
  }
}

export class LastGameError extends DomainError {
  readonly code = 'settings.last_game'

  constructor() {
    super('At least one game must stay enabled')
  }
}

export class SettingsNotSyncedError extends DomainError {
  readonly code = 'settings.not_synced'

  constructor(what: string) {
    super(`${what} has not synced to this device yet`)
  }
}

export class StudySettingsRepository {
  private readonly database: SqlDatabase
  private readonly clock: () => Date

  constructor(database: SqlDatabase, clock: () => Date = () => new Date()) {
    this.database = database
    this.clock = clock
  }

  async load(ownerId: string): Promise<StudySettings> {
    const row = await this.database.getOptional<{ shuffle_cards: number; window_size: number }>(
      selectStudySettings.sql,
      [ownerId],
    )
    const games = await this.database.getAll<{ code: string; is_enabled: number }>(
      selectStudyGameSettings.sql,
    )
    const disabled = new Set(games.filter((game) => Number(game.is_enabled) !== 1).map((game) => game.code))
    const enabledSteps = NEW_LEARNING_STEPS.filter((step) => !disabled.has(step))
    const windowSize = Number(row?.window_size)
    return {
      shuffleCards: row === null ? DEFAULT_STUDY_SETTINGS.shuffleCards : Number(row.shuffle_cards) === 1,
      windowSize: isLearningWindowSize(windowSize) ? windowSize : DEFAULT_STUDY_SETTINGS.windowSize,
      enabledSteps: enabledSteps.length > 0 ? enabledSteps : [...NEW_LEARNING_STEPS],
    }
  }

  async setShuffleCards(ownerId: string, shuffleCards: boolean): Promise<void> {
    await this.updateSettings(ownerId, 'shuffle_cards', shuffleCards ? 1 : 0)
  }

  async setWindowSize(ownerId: string, windowSize: number): Promise<void> {
    if (!isLearningWindowSize(windowSize)) throw new InvalidWindowSizeError(windowSize)
    await this.updateSettings(ownerId, 'window_size', windowSize)
  }

  async setGameEnabled(step: string, enabled: boolean): Promise<void> {
    if (!isNewLearningStep(step)) throw new RangeError(`Unknown game ${step}`)
    await this.database.writeTransaction(async (transaction) => {
      const row = await transaction.getOptional<{ id: string; is_enabled: number }>(
        selectStudyGameSettingByCode.sql,
        [step],
      )
      if (row === null) throw new SettingsNotSyncedError(`The setting for ${step}`)
      if ((Number(row.is_enabled) === 1) === enabled) return
      if (!enabled) {
        const others = await transaction.getOptional<{ count: number }>(
          countOtherEnabledGames.sql,
          [row.id],
        )
        if (Number(others?.count ?? 0) === 0) throw new LastGameError()
      }
      await transaction.execute(updateStudyGameEnabled.sql, [
        enabled ? 1 : 0,
        this.clock().toISOString(),
        row.id,
      ])
    })
  }

  private async updateSettings(ownerId: string, column: 'shuffle_cards' | 'window_size', value: number): Promise<void> {
    await this.database.writeTransaction(async (transaction) => {
      const row = await transaction.getOptional<{ id: string }>(selectStudySettingsId.sql, [ownerId])
      if (row === null) throw new SettingsNotSyncedError('study_settings')
      const update = column === 'shuffle_cards' ? updateStudySettingsShuffle : updateStudySettingsWindowSize
      await transaction.execute(update.sql, [value, this.clock().toISOString(), ownerId])
    })
  }
}
