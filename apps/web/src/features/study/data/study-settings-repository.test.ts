import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { DEFAULT_STUDY_SETTINGS, InvalidWindowSizeError, LastGameError, SettingsNotSyncedError, StudySettingsRepository } from './study-settings-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const GAMES = ['review', 'match', 'guess', 'recall', 'fill']

describe('StudySettingsRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: StudySettingsRepository

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    repository = new StudySettingsRepository(database, () => new Date('2026-11-10T12:00:00.000Z'))
  })

  async function seedAccount() {
    await database.execute("INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size) VALUES (?, ?, 1, 5)", [OWNER, OWNER])
    for (const [index, code] of GAMES.entries()) {
      await database.execute('INSERT INTO study_games (id, code, sort_order) VALUES (?, ?, ?)', [String(index + 1), code, index + 1])
      await database.execute('INSERT INTO study_game_settings (id, owner_id, game_id, is_enabled) VALUES (?, ?, ?, 1)', [`gs-${code}`, OWNER, index + 1])
    }
  }

  it('uses the defaults until the account rows sync', async () => {
    expect(await repository.load(OWNER)).toEqual(DEFAULT_STUDY_SETTINGS)
    await expect(repository.setWindowSize(OWNER, 10)).rejects.toBeInstanceOf(SettingsNotSyncedError)
  })

  it('saves shuffle and window size, refusing sizes outside 5/10/15/20', async () => {
    await seedAccount()
    await repository.setShuffleCards(OWNER, false)
    await repository.setWindowSize(OWNER, 15)
    expect(await repository.load(OWNER)).toMatchObject({ shuffleCards: false, windowSize: 15 })
    await expect(repository.setWindowSize(OWNER, 7)).rejects.toBeInstanceOf(InvalidWindowSizeError)
    expect((await repository.load(OWNER)).windowSize).toBe(15)
  })

  it('turns games off and on, but never the last enabled one', async () => {
    await seedAccount()
    for (const code of ['match', 'guess', 'recall', 'fill']) await repository.setGameEnabled(code, false)
    expect((await repository.load(OWNER)).enabledSteps).toEqual(['review'])
    await expect(repository.setGameEnabled('review', false)).rejects.toBeInstanceOf(LastGameError)
    await repository.setGameEnabled('fill', true)
    expect((await repository.load(OWNER)).enabledSteps).toEqual(['review', 'fill'])
  })

  it('falls back to every game if the stored state has none enabled', async () => {
    await seedAccount()
    await database.execute('UPDATE study_game_settings SET is_enabled = 0')
    expect((await repository.load(OWNER)).enabledSteps).toEqual(GAMES)
  })
})
