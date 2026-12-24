import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { createRecentFormat } from './recent-format'

function device() {
  const database = new SqliteTestDatabase(localSchemaSql())
  const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
  for (const level of ['i', 'ii']) {
    run('INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', `topik-${level}`, `topik_${level}`, 'paper', level)
    run(
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES (?, ?, 1, 's', 1, 1, 60, '2026-11-01T00:00:00.000Z', NULL, '{}', ?, '[]', NULL)`,
      `version-${level}`,
      `exam-${level}`,
      JSON.stringify({ code: `topik_${level}`, delivery: 'paper', name: level }),
    )
  }
  const attempt = (id: string, level: string, startedAt: string, lastActivityAt: string) =>
    run(
      `INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, last_activity_at) VALUES (?, 'u', ?, 'practice', 'reading', 'in_progress', ?, ?)`,
      id,
      `version-${level}`,
      startedAt,
      lastActivityAt,
    )
  return { recent: createRecentFormat(database, 'u'), attempt }
}

describe('the exam format used last (TPK-CLI-65)', () => {
  it('knows none for a new learner', async () => {
    expect(await device().recent.read()).toBeNull()
  })

  it('takes the format of the attempt worked on last while no visit is saved', async () => {
    const { recent, attempt } = device()
    attempt('a', 'ii', '2026-12-01T00:00:00.000Z', '2026-12-20T00:00:00.000Z')
    attempt('b', 'i', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z')
    expect(await recent.read()).toBe('topik-ii')
  })

  it('lets a saved visit win over the attempts, whether the learner opened the format or one of its exams', async () => {
    const { recent, attempt } = device()
    attempt('a', 'i', '2026-12-20T00:00:00.000Z', '2026-12-20T00:00:00.000Z')
    expect(await recent.remember({ formatId: 'topik-ii' })).toBe('topik-ii')
    expect(await recent.read()).toBe('topik-ii')
    expect(await recent.remember({ examId: 'exam-i' })).toBe('topik-i')
    expect(await recent.read()).toBe('topik-i')
  })

  it('saves nothing for an exam the device does not know', async () => {
    const { recent } = device()
    expect(await recent.remember({ examId: 'unknown' })).toBeNull()
    expect(await recent.read()).toBeNull()
  })
})
