import { describe, expect, it } from 'vitest'

import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { localSchemaSql } from '../../../../tests/local-schema'

import { readStudyStreak } from './study-streak'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('readStudyStreak', () => {
  it('counts a day once over installs and pairs, and only a day with an answer', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    await database.execute(
      "INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES ('a', ?1, 'd1', '2026-11-12', 1), ('b', ?1, 'd2', '2026-11-12', 1), ('c', ?1, 'd1', '2026-11-13', 1), ('d', ?1, 'd1', '2026-11-11', 9000)",
      [OWNER],
    )
    await database.execute(
      `INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count)
       VALUES ('p1', ?1, 'a', 1, 2, 1, 0, 0, 0), ('p2', ?1, 'b', 1, 3, 0, 0, 0, 2), ('p3', ?1, 'c', 1, 2, 0, 1, 0, 0), ('p4', ?1, 'd', 1, 2, 0, 0, 0, 0)`,
      [OWNER],
    )
    const streak = await readStudyStreak(database, new Date(2026, 10, 13, 9))
    expect(streak.current).toBe(2)
    expect(streak.longest).toBe(2)
    expect(streak.week.filter((day) => day.studied).map((day) => day.day)).toEqual(['2026-11-12', '2026-11-13'])
  })
})

describe('readStudyStreak with exam attempts', () => {
  it('counts a day with work on an exam attempt, by its local day, started, answered or submitted', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    const local = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString()
    await database.execute(
      "INSERT INTO exam_attempts (id, user_id, version_id, mode, status, started_at, last_activity_at, submitted_at) VALUES ('x1', ?1, 'v', 'mock', 'submitted', ?2, ?3, ?3), ('x2', ?1, 'v', 'practice', 'in_progress', ?4, NULL, NULL)",
      [OWNER, local(11, 23), local(12, 0), local(13, 8)],
    )
    const streak = await readStudyStreak(database, new Date(2026, 10, 13, 9))
    expect(streak.current).toBe(3)
    expect(streak.week.filter((day) => day.studied).map((day) => day.day)).toEqual(['2026-11-11', '2026-11-12', '2026-11-13'])
  })
})

describe('readStreakCalendar', () => {
  it('gives each day its answers, study time and exam work; the streak counts the same study days', async () => {
    const { readStreakCalendar } = await import('./study-streak')
    const database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES ('a', ?1, 'd1', '2026-11-10', 1), ('b', ?1, 'd2', '2026-11-10', 1), ('c', ?1, 'd1', '2026-11-12', 5)", [OWNER])
    await database.execute(
      `INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count, learning_ms, repeating_ms)
       VALUES ('p1', ?1, 'a', 1, 2, 3, 1, 0, 0, 60000, 0), ('p2', ?1, 'b', 1, 3, 0, 0, 2, 0, 0, 30000), ('p3', ?1, 'c', 1, 2, 0, 0, 0, 0, 0, 0)`,
      [OWNER],
    )
    await database.execute("INSERT INTO exam_attempts (id, user_id, version_id, mode, status, started_at) VALUES ('x', ?1, 'v', 'mock', 'in_progress', ?2)", [OWNER, new Date(2026, 10, 11, 20).toISOString()])
    const data = await readStreakCalendar(database, new Date(2026, 10, 12, 9))
    expect(data.activity.get('2026-11-10')).toEqual({ answers: 6, studyMs: 90000, exam: false })
    expect(data.activity.get('2026-11-11')).toEqual({ answers: 0, studyMs: 0, exam: true })
    expect(data.activity.get('2026-11-12')).toEqual({ answers: 0, studyMs: 0, exam: false })
    expect(data.streak).toMatchObject({ current: 2, longest: 2, studiedToday: false })
    expect(data.firstStudyDay).toBe('2026-11-10')
  })
})
