import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readStats } from './stats-reader'
import { StudyDayRepository } from './study-day-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const enVi = { firstLanguageId: 1, secondLanguageId: 2 }
const jaVi = { firstLanguageId: 3, secondLanguageId: 2 }
const TODAY = new Date(2026, 11, 9, 9)

describe('readStats (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let writer: StudyDayRepository
  let ids: number

  const review = (now: Date, pair: typeof enVi, cardId: string, correct: boolean) =>
    database.writeTransaction((tx) => writer.recordAnswer(tx, { ownerId: OWNER, deviceId: 'phone', now, ...pair }, { cardId, kind: 'repeat', correct, status: 'repeated' }))

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    ids = 0
    writer = new StudyDayRepository(() => `id-${++ids}`)
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr'), ('3', 'ja', 'Japanese', 'ltr')")
  })

  it('reads the period and the one before it, one point per day, with the pairs that have statistics', async () => {
    await review(new Date(2026, 11, 8, 9), enVi, 'c1', true)
    await review(new Date(2026, 11, 8, 10), jaVi, 'c2', false)
    await review(new Date(2026, 10, 30, 9), enVi, 'c3', true)
    const two = await readStats(database, { period: 2, pair: null, today: TODAY })
    expect(two.series).toHaveLength(14)
    expect(two.series.at(-2)).toMatchObject({ day: '2026-12-08', rightRepeatCount: 1, wrongRepeatCount: 1 })
    expect(two.series.filter((point) => point.rightRepeatCount > 0).map((point) => point.day)).toEqual(['2026-11-30', '2026-12-08'])
    expect(two.previous).toHaveLength(14)
    expect(two.pairs.map((pair) => pair.label)).toEqual(['English – Vietnamese', 'Vietnamese – Japanese'])

    const one = await readStats(database, { period: 1, pair: null, today: TODAY })
    expect(one.series).toHaveLength(7)
    expect(one.previous.filter((point) => point.rightRepeatCount > 0).map((point) => point.day)).toEqual(['2026-11-30'])
  })

  it('counts one pair only when asked to', async () => {
    await review(new Date(2026, 11, 8, 9), enVi, 'c1', true)
    await review(new Date(2026, 11, 8, 10), jaVi, 'c2', false)
    const data = await readStats(database, { period: 1, pair: { lower: 1, higher: 2 }, today: TODAY })
    expect(data.series.at(-2)).toMatchObject({ rightRepeatCount: 1, wrongRepeatCount: 0 })
  })

  it('counts every card by its review box: a card without progress is new, an excluded card is not counted', async () => {
    await database.execute(
      `INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES
        ('box-0', 0, 0, 0, 'move_to_first_box', '2026-01-01'),
        ('box-4', 4, 0, 50, 'move_to_first_box', '2026-01-01'),
        ('box-100', 100, 0, 100, 'move_to_first_box', '2026-01-01')`,
    )
    await database.execute("INSERT INTO cards (id, owner_id, deck_id) VALUES ('k1', ?1, 'd'), ('k2', ?1, 'd'), ('k3', ?1, 'd'), ('k4', ?1, 'd'), ('k5', ?1, 'd')", [OWNER])
    await database.execute(
      `INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded) VALUES
        ('k1', ?1, 'box-100', 3, 3, 0), ('k2', ?1, 'box-4', 2, 1, 0), ('k3', ?1, 'box-0', 0, 0, 0), ('k4', ?1, 'box-100', 3, 3, 1)`,
      [OWNER],
    )
    const { boxes } = await readStats(database, { period: 2, pair: null, today: TODAY })
    expect(boxes).toEqual({ total: 4, byBox: { 0: 2, 1: 0, 2: 0, 3: 0, 4: 1, 5: 0, 6: 0, 7: 0, 100: 1 } })
  })

  it('reads the streak, the study days of the month and the exams graded in the period', async () => {
    await database.execute("INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES ('a', ?1, 'd1', '2026-12-07', 1), ('b', ?1, 'd1', '2026-12-08', 1), ('c', ?1, 'd1', '2026-11-20', 1)", [OWNER])
    await database.execute(
      `INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count)
       VALUES ('p1', ?1, 'a', 1, 2, 1, 0, 0, 0), ('p2', ?1, 'b', 1, 2, 0, 0, 1, 0), ('p3', ?1, 'c', 1, 2, 1, 0, 0, 0)`,
      [OWNER],
    )
    await database.execute(
      `INSERT INTO exam_results (id, user_id, total_score, max_score, graded_at) VALUES
        ('r1', ?1, 155, 300, ?2), ('r2', ?1, 168, 300, ?3), ('r3', ?1, 90, 300, ?4)`,
      [OWNER, new Date(2026, 11, 1, 10).toISOString(), new Date(2026, 11, 8, 10).toISOString(), new Date(2026, 9, 1, 10).toISOString()],
    )
    const data = await readStats(database, { period: 2, pair: null, today: TODAY })
    expect(data.streak).toEqual({ current: 2, longest: 2, daysInMonth: 2 })
    expect(data.exams).toEqual({ count: 2, latest: { score: 168, max: 300 }, change: 13 })
  })
})
