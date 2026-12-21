import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { deleteExamTarget, listExamTargets, listMistakeVault, recordAttemptMistakes, removeMistakeEntry, reviewMistakeEntry, saveExamTarget } from './exam-mistake-store'
import { createLocalExamStore, ExamRuleError } from './exam-local-store'

const USER = 'user-1'
const OTHER = 'user-2'
const NOW = '2026-12-16T00:00:00.000Z'
const VERSION = 'version-1'
const EXAM = 'exam-1'

const question = (ref: string, type: 'mcq' | 'fill', points: number) => ({
  ref,
  type,
  prompt: `prompt ${ref}`,
  points,
  media: null,
  options: type === 'mcq' ? [1, 2, 3, 4].map((position) => ({ position, body: `option ${position}`, media: null })) : [],
})
const sections = [
  { skill: 'listening', position: 1, question_count: 2, duration_seconds: 60, max_score: 4 },
  { skill: 'reading', position: 2, question_count: 1, duration_seconds: 60, max_score: 3 },
]
const snapshot = {
  sections,
  groups: [
    { ref: 'g1', skill: 'listening', kind: 'audio', body: '', media: null, position: 1, questions: [question('q1', 'mcq', 2), question('q2', 'mcq', 2)] },
    { ref: 'g2', skill: 'reading', kind: 'passage', body: 'passage', media: null, position: 2, questions: [question('q3', 'fill', 3)] },
  ],
}
const keys = { q1: { correct: 1, explanation: 'one' }, q2: { correct: 2, explanation: 'two' }, q3: { correct: ['Seoul'], explanation: 'capital' } }

function device() {
  const database = new SqliteTestDatabase(localSchemaSql())
  const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
  run(`INSERT INTO exam_formats (id, code, delivery, name) VALUES ('format-1', 'topik_i', 'paper', 'TOPIK I')`)
  run(`INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)`, EXAM)
  run(
    `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
     VALUES (?, ?, 1, 'scale-1', 3, 7, 120, '2026-11-01T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
    VERSION,
    EXAM,
    JSON.stringify({ code: 'T1', title: 'TOPIK I test', kind: 'test' }),
    JSON.stringify({ code: 'topik_i', delivery: 'paper', name: 'TOPIK I' }),
    JSON.stringify(sections),
    JSON.stringify({ id: 'blueprint-1', version: 1 }),
  )
  run(`INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES ('scale-1', 'blueprint-1', 1)`)
  run(`INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES ('band-1', 'scale-1', 1, 2)`)
  run(
    `INSERT INTO exam_version_index (id, version_id, ref, number, skill, group_ref, type, points) VALUES
     ('i1', ?1, 'q1', 1, 'listening', 'g1', 'mcq', 2), ('i2', ?1, 'q2', 2, 'listening', 'g1', 'mcq', 2), ('i3', ?1, 'q3', 3, 'reading', 'g2', 'fill', 3)`,
    VERSION,
  )
  run(`INSERT INTO exam_version_contents (id, snapshot) VALUES (?, ?)`, VERSION, JSON.stringify(snapshot))
  run(`INSERT INTO exam_version_keys (id, keys) VALUES (?, ?)`, VERSION, JSON.stringify(keys))
  run(`INSERT INTO exam_version_transcripts (id, transcripts) VALUES (?, ?)`, VERSION, JSON.stringify({ g1: 'audio script' }))
  return { database }
}

describe('Mistake Vault store (local SQLite, client schema)', () => {
  it('adds new mistakes in box 1 for tomorrow and relapses a kept one instead of adding it twice', async () => {
    const { database } = device()
    expect(await recordAttemptMistakes(database, USER, EXAM, VERSION, [{ questionRef: 'q1', skill: 'listening' }, { questionRef: 'q1', skill: 'listening' }], NOW)).toBe(1)
    const [first] = await listMistakeVault(database, USER)
    expect(first).toMatchObject({ examId: EXAM, versionId: VERSION, questionRef: 'q1', skill: 'listening', box: 1, wrongCount: 1, streak: 0, nextReviewAt: '2026-12-17T00:00:00.000Z' })

    const reviewed = await reviewMistakeEntry(database, USER, first!.id, true, NOW)
    expect(reviewed).toMatchObject({ box: 2, streak: 1, nextReviewAt: '2026-12-19T00:00:00.000Z' })
    await recordAttemptMistakes(database, USER, EXAM, VERSION, [{ questionRef: 'q1', skill: 'listening' }, { questionRef: 'q3', skill: 'reading' }], '2026-12-18T00:00:00.000Z')
    const entries = await listMistakeVault(database, USER)
    expect(entries).toHaveLength(2)
    expect(entries.find((entry) => entry.questionRef === 'q1')).toMatchObject({ id: first!.id, box: 1, streak: 0, wrongCount: 2 })
  })

  it('keeps each learner to their own entries', async () => {
    const { database } = device()
    await recordAttemptMistakes(database, USER, EXAM, VERSION, [{ questionRef: 'q1', skill: 'listening' }], NOW)
    await recordAttemptMistakes(database, OTHER, EXAM, VERSION, [{ questionRef: 'q1', skill: 'listening' }], NOW)
    const [mine] = await listMistakeVault(database, USER)
    await expect(reviewMistakeEntry(database, OTHER, mine!.id, true, NOW)).rejects.toBeInstanceOf(ExamRuleError)
    await removeMistakeEntry(database, OTHER, mine!.id)
    expect(await listMistakeVault(database, USER)).toHaveLength(1)
    await removeMistakeEntry(database, USER, mine!.id)
    expect(await listMistakeVault(database, USER)).toHaveLength(0)
    expect(await listMistakeVault(database, OTHER)).toHaveLength(1)
  })

  it('puts only the questions answered wrong into the vault, leaving the unanswered ones out', async () => {
    const { database } = device()
    const store = createLocalExamStore(database, USER, () => new Date(NOW))
    const payload = await store.startAttempt(VERSION, 'mock', null)
    await store.saveAnswer(payload.attempt.id, 'q1', 1, 1000)
    await store.saveAnswer(payload.attempt.id, 'q3', 'Busan', 1000)
    expect(await store.submitAttempt(payload.attempt.id)).toBe('submitted')
    const entries = await listMistakeVault(database, USER)
    expect(entries.map((entry) => [entry.questionRef, entry.skill, entry.examId]).sort()).toEqual([
      ['q3', 'reading', EXAM],
    ])
  })
})

describe('exam targets store', () => {
  it('saves one target per format, updates it in place and deletes it', async () => {
    const { database } = device()
    const saved = await saveExamTarget(database, USER, { formatId: 'format-1', targetLevel: 2, examDate: '2027-04-12' }, NOW)
    expect(saved).toMatchObject({ formatId: 'format-1', targetLevel: 2, targetScore: null, examDate: '2027-04-12', dailyMinutes: 15 })
    const changed = await saveExamTarget(database, USER, { formatId: 'format-1', targetLevel: 3, targetScore: 150, dailyMinutes: 30 }, NOW)
    expect(changed.id).toBe(saved.id)
    expect(await listExamTargets(database, USER)).toEqual([{ ...changed, updatedAt: NOW }])
    await deleteExamTarget(database, USER, saved.id)
    expect(await listExamTargets(database, USER)).toEqual([])
  })

  it('refuses a target outside the allowed ranges', async () => {
    const { database } = device()
    await expect(saveExamTarget(database, USER, { formatId: 'format-1', targetLevel: 0 })).rejects.toBeInstanceOf(ExamRuleError)
    await expect(saveExamTarget(database, USER, { formatId: 'format-1', targetLevel: 2, dailyMinutes: 200 })).rejects.toBeInstanceOf(ExamRuleError)
    await expect(saveExamTarget(database, USER, { formatId: 'format-1', targetLevel: 2, targetScore: -1 })).rejects.toBeInstanceOf(ExamRuleError)
    await expect(saveExamTarget(database, USER, { formatId: 'format-1', targetLevel: 2, examDate: 'soon' })).rejects.toBeInstanceOf(ExamRuleError)
  })
})
