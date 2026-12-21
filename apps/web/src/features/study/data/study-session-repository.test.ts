import { beforeEach, describe, expect, it } from 'vitest'

import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import type { NewLearningState } from '../domain/session-state'

import {
  InvalidStudySessionStateError,
  StudySessionClosedError,
  StudySessionNotFoundError,
  StudySessionRepository,
  type SessionStamp,
} from './study-session-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DECK = '11111111-1111-4111-8111-111111111111'
const CARD_1 = '33333333-3333-4333-8333-333333333331'
const CARD_2 = '33333333-3333-4333-8333-333333333332'

describe('StudySessionRepository (local SQLite)', () => {
  let database: SqliteTestDatabase
  let repository: StudySessionRepository
  let tick: number
  let ids: number

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql(['study_sessions', 'card_completed_games']))
    tick = 0
    ids = 0
    repository = new StudySessionRepository(
      database,
      () => new Date(Date.UTC(2026, 10, 4, 10, 0, tick++)),
      () => `22222222-2222-4222-8222-${String(++ids).padStart(12, '0')}`,
    )
  })

  it('starts a session at Review with revision 1 and finds it again (resume after restart)', async () => {
    const started = await repository.start(OWNER, DECK, [CARD_1, CARD_2])
    expect(started).toMatchObject({ status: 'active', revision: 1 })

    const reopened = new StudySessionRepository(database)
    const resumed = await reopened.findResumable()
    expect(resumed?.id).toBe(started.id)
    expect(resumed?.state).toEqual(started.state)
  })

  it('bumps the revision on every save and keeps the in-progress answer', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_1, CARD_2])
    const midGame: NewLearningState = {
      ...session.state,
      currentStep: 'match',
      position: 1,
      pending: { cardId: CARD_2, revealed: true, answer: 'thịnh vượng' },
      results: { review: { [CARD_1]: 'correct', [CARD_2]: 'wrong' } },
    }
    expect(await repository.save(session.id, midGame)).toBe(2)
    expect(await repository.save(session.id, midGame, { status: 'paused' })).toBe(3)

    const resumed = await repository.findResumable()
    expect(resumed).toMatchObject({ status: 'paused', revision: 3, state: midGame })
  })

  it('stores snapshot version 4 on start, save and complete (a v3 row is upgraded the first time it is written)', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_1, CARD_2])
    const versionOf = async () => (await database.getAll<{ state_schema_version: number }>('SELECT state_schema_version FROM study_sessions WHERE id = ?1', [session.id]))[0]?.state_schema_version
    expect(await versionOf()).toBe(4)

    const { learned: _learned, ...v3State } = session.state
    await database.execute('UPDATE study_sessions SET state = ?1, state_schema_version = 3 WHERE id = ?2', [JSON.stringify(v3State), session.id])
    const resumed = await new StudySessionRepository(database).findResumable()
    expect(resumed?.state.learned).toEqual([])
    await repository.save(session.id, resumed!.state)
    expect(await versionOf()).toBe(4)
    expect(JSON.parse((await database.getAll<{ state: string }>('SELECT state FROM study_sessions WHERE id = ?1', [session.id]))[0]!.state)).toHaveProperty('learned', [])
  })

  it('commits snapshot and progress together, or neither', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_1, CARD_2])
    const next = { ...session.state, position: 1 }

    await expect(
      repository.save(session.id, next, {
        withProgress: async (transaction) => {
          await transaction.execute("INSERT INTO card_completed_games (id, owner_id, card_id, game_id) VALUES ('g1', ?, ?, 1)", [OWNER, CARD_1])
          throw new Error('progress write failed')
        },
      }),
    ).rejects.toThrow('progress write failed')

    expect((await repository.findResumable())?.revision).toBe(1)
    expect(await database.getAll('SELECT * FROM card_completed_games')).toHaveLength(0)

    await repository.save(session.id, next, {
      withProgress: async (transaction) => {
        await transaction.execute("INSERT INTO card_completed_games (id, owner_id, card_id, game_id) VALUES ('g1', ?, ?, 1)", [OWNER, CARD_1])
      },
    })
    expect((await repository.findResumable())?.revision).toBe(2)
    expect(await database.getAll('SELECT * FROM card_completed_games')).toHaveLength(1)
  })

  it('rejects invalid snapshots before touching the database', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_1, CARD_2])
    await expect(repository.save(session.id, { ...session.state, position: 7 })).rejects.toBeInstanceOf(
      InvalidStudySessionStateError,
    )
    expect((await repository.findResumable())?.revision).toBe(1)
  })

  it('completes a session, after which it is no longer resumable or writable', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_1])
    expect(await repository.complete(session.id, session.state)).toBe(2)
    expect(await repository.findResumable()).toBeNull()
    await expect(repository.save(session.id, session.state)).rejects.toBeInstanceOf(StudySessionClosedError)

    const row = await database.getOptional<{ completed_at: string | null }>('SELECT completed_at FROM study_sessions')
    expect(row?.completed_at).not.toBeNull()
  })

  it('discards a session on "start over"', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_1])
    await repository.discard(session.id)
    expect(await repository.findResumable()).toBeNull()
    await expect(repository.save(session.id, session.state)).rejects.toBeInstanceOf(StudySessionNotFoundError)
  })

  it('resumes the most recently updated session and skips corrupt snapshots', async () => {
    const older = await repository.start(OWNER, DECK, [CARD_1])
    const newer = await repository.start(OWNER, DECK, [CARD_2])
    expect((await repository.findResumable())?.id).toBe(newer.id)

    await database.execute("UPDATE study_sessions SET state = '{not json' WHERE id = ?", [newer.id])
    expect((await repository.findResumable())?.id).toBe(older.id)
  })

  describe('watchStamp (session-multitab AC-M9..M12)', () => {
    function watchable(inner: SqliteTestDatabase) {
      const waiting = new Set<() => void>()
      const changed = () => [...waiting].forEach((wake) => wake())
      return {
        getAll: <T>(sql: string, parameters?: unknown[]) => inner.getAll<T>(sql, parameters),
        getOptional: <T>(sql: string, parameters?: unknown[]) => inner.getOptional<T>(sql, parameters),
        execute: async (sql: string, parameters?: unknown[]) => {
          const result = await inner.execute(sql, parameters)
          changed()
          return result
        },
        writeTransaction: async <T>(callback: (transaction: SqlExecutor) => Promise<T>) => {
          const result = await inner.writeTransaction(callback)
          changed()
          return result
        },
        async *watch(sql: string, parameters: unknown[] = [], options: { signal?: AbortSignal } = {}) {
          for (;;) {
            yield { rows: { _array: await inner.getAll(sql, parameters) } }
            const signal = options.signal
            if (signal?.aborted) return
            await new Promise<void>((resolve) => {
              waiting.add(resolve)
              signal?.addEventListener('abort', () => resolve(), { once: true })
            })
            if (signal?.aborted) return
          }
        },
      } satisfies SqlDatabase & { watch: unknown }
    }

    it('yields the row now, after each save, and null once the row is gone, until aborted', async () => {
      const watched = new StudySessionRepository(watchable(database) as unknown as SqlDatabase, () => new Date(Date.UTC(2026, 10, 4, 10, 0, tick++)), () => '22222222-2222-4222-8222-000000000001')
      const session = await watched.start(OWNER, DECK, [CARD_1, CARD_2])
      const controller = new AbortController()
      const seen: (SessionStamp | null)[] = []
      const done = (async () => {
        for await (const stamp of watched.watchStamp(session.id, controller.signal)) seen.push(stamp)
      })()
      const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
      await settle()
      await watched.save(session.id, { ...session.state, position: 1 })
      await settle()
      await watched.discard(session.id)
      await settle()
      controller.abort()
      await done
      expect(seen.map((stamp) => stamp && { revision: stamp.revision, status: stamp.status, position: stamp.state.position })).toEqual([
        { revision: 1, status: 'active', position: 0 },
        { revision: 2, status: 'active', position: 1 },
        null,
      ])
    })

    it('reports a completed session as completed, and skips a snapshot that does not validate', async () => {
      const watched = new StudySessionRepository(watchable(database) as unknown as SqlDatabase, undefined, () => '22222222-2222-4222-8222-000000000002')
      const session = await watched.start(OWNER, DECK, [CARD_1])
      const controller = new AbortController()
      const seen: (SessionStamp | null)[] = []
      const done = (async () => {
        for await (const stamp of watched.watchStamp(session.id, controller.signal)) seen.push(stamp)
      })()
      const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
      await settle()
      await database.execute("UPDATE study_sessions SET state = '{\"broken\":true}', revision = 5 WHERE id = ?", [session.id])
      await settle()
      await watched.complete(session.id, session.state)
      await settle()
      controller.abort()
      await done
      expect(seen.map((stamp) => stamp?.status)).toEqual(['active', 'completed'])
    })

    it('yields nothing on a database without `watch`', async () => {
      const session = await repository.start(OWNER, DECK, [CARD_1])
      const seen: unknown[] = []
      for await (const stamp of repository.watchStamp(session.id)) seen.push(stamp)
      expect(seen).toEqual([])
    })
  })
})
