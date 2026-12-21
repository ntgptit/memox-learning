import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readDownloadedExamSources } from './exam-sprint-sources'

const group = {
  ref: 'g1',
  skill: 'reading',
  kind: 'passage',
  body: 'text',
  media: null,
  instruction: 'Choose.',
  position: 1,
  questions: [
    { ref: 'q1', number: 1, type: 'mcq', prompt: 'p1', points: 2, media: null, options: [{ position: 1, body: 'a', media: null }] },
    { ref: 'q2', number: 2, type: 'fill', prompt: 'p2', points: 3, media: null, options: [] },
  ],
}

describe('downloaded exam sources', () => {
  it('reads groups, keys and transcripts of downloaded versions only', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
    for (const id of ['v1', 'v2']) {
      run(
        `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, exam, sections) VALUES (?, 'e1', 1, 's1', 2, 5, 60, '2026-11-01', ?, '[]')`,
        id,
        JSON.stringify({ code: 'T', title: `Exam ${id}` }),
      )
    }
    run(`INSERT INTO exam_version_contents (id, snapshot) VALUES ('v1', ?)`, JSON.stringify({ sections: [], groups: [group] }))
    run(`INSERT INTO exam_version_keys (id, keys) VALUES ('v1', ?)`, JSON.stringify({ q1: { correct: 1, explanation: 'why' }, q2: { correct: ['Seoul'] }, q3: { correct: { bad: true } } }))
    run(`INSERT INTO exam_version_transcripts (id, transcripts) VALUES ('v1', ?)`, JSON.stringify({ g1: 'script' }))
    const sources = await readDownloadedExamSources(database)
    expect(sources).toHaveLength(1)
    expect(sources[0]).toMatchObject({ versionId: 'v1', examId: 'e1', examTitle: 'Exam v1', transcripts: { g1: 'script' } })
    expect(sources[0]?.groups[0]?.questions.map((question) => question.ref)).toEqual(['q1', 'q2'])
    expect(sources[0]?.keys).toEqual({ q1: { rightAnswer: 1, explanation: 'why' }, q2: { rightAnswer: ['Seoul'], explanation: '' } })
  })
})
