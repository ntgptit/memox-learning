import { describe, expect, it } from 'vitest'

import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { createServerClock } from '../domain/server-clock'
import { createDeviceExamBackend } from './exam-backend'
import { ASSIGNMENT_NOT_OPEN, createLocalExamStore, ExamNotDownloadedError, ExamRuleError, readDownloadSize } from './exam-local-store'
import { isRuleViolation } from './exam-attempts'
import * as sqlStatements from './statements'
import { insertExamAttempt } from './statements'

const USER = 'user-1'
const VERSION = 'version-1'
const EXAM = 'exam-1'

const sections = [
  { skill: 'listening', position: 1, question_count: 1, duration_seconds: 60, max_score: 2 },
  { skill: 'reading', position: 2, question_count: 1, duration_seconds: 60, max_score: 3 },
]
const question = (ref: string, type: 'mcq' | 'fill', points: number) => ({
  ref,
  type,
  prompt: `prompt ${ref}`,
  points,
  media: null,
  options: type === 'mcq' ? [1, 2, 3, 4].map((position) => ({ position, body: `option ${position}`, media: null })) : [],
})
const snapshot = {
  sections,
  groups: [
    { ref: 'g1', skill: 'listening', kind: 'audio', body: '', media: null, position: 1, questions: [question('q1', 'mcq', 2)] },
    { ref: 'g2', skill: 'reading', kind: 'passage', body: 'passage', media: null, position: 2, questions: [question('q2', 'fill', 3)] },
  ],
}
const keys = { q1: { correct: 1, explanation: 'one' }, q2: { correct: ['Seoul'], explanation: 'capital' } }

function device(start = '2026-11-12T08:00:00.000Z') {
  const database = new SqliteTestDatabase(localSchemaSql())
  const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
  run(`INSERT INTO exam_formats (id, code, delivery, name) VALUES ('format-1', 'topik_i', 'paper', 'TOPIK I')`)
  run(`INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)`, EXAM)
  run(
    `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
     VALUES (?, ?, 1, 'scale-1', 2, 5, 120, '2026-11-01T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
    VERSION,
    EXAM,
    JSON.stringify({ code: 'T1', title: 'TOPIK I test' }),
    JSON.stringify({ code: 'topik_i', delivery: 'paper', name: 'TOPIK I' }),
    JSON.stringify(sections),
    JSON.stringify({ id: 'blueprint-1', version: 3 }),
  )
  run(`INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES ('scale-1', 'blueprint-1', 2)`)
  run(`INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES ('band-1', 'scale-1', 1, 2), ('band-2', 'scale-1', 2, 5)`)
  run(
    `INSERT INTO exam_version_index (id, version_id, ref, number, skill, group_ref, type, points) VALUES
     ('i1', ?1, 'q1', 1, 'listening', 'g1', 'mcq', 2), ('i2', ?1, 'q2', 2, 'reading', 'g2', 'fill', 3)`,
    VERSION,
  )
  const clock = { now: new Date(start) }
  const store = createLocalExamStore(database, USER, () => clock.now)
  const download = () => {
    run(`INSERT INTO exam_version_contents (id, snapshot) VALUES (?, ?)`, VERSION, JSON.stringify(snapshot))
    run(`INSERT INTO exam_version_keys (id, keys) VALUES (?, ?)`, VERSION, JSON.stringify(keys))
    run(`INSERT INTO exam_version_transcripts (id, transcripts) VALUES (?, ?)`, VERSION, JSON.stringify({ g1: 'audio script' }))
  }
  const advance = (ms: number) => {
    clock.now = new Date(clock.now.getTime() + ms)
  }
  const rows = <T>(sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).all(...(parameters as never[])) as T[]
  const setKind = (kind: 'test' | 'practice') => run(`UPDATE exam_versions SET exam = json_set(exam, '$.kind', ?)`, kind)
  return { database, store, download, advance, rows, run, setKind }
}

function slowDevice(database: SqlDatabase, onStatement: (statement: string) => void): SqlDatabase {
  const nextTurn = () => new Promise<void>((resolve) => setImmediate(resolve))
  const slow = (executor: SqlExecutor): SqlExecutor => ({
    execute: async (statement, parameters) => {
      await nextTurn()
      onStatement(statement)
      return executor.execute(statement, parameters)
    },
    getAll: async <T>(statement: string, parameters?: unknown[]) => {
      await nextTurn()
      onStatement(statement)
      return executor.getAll<T>(statement, parameters)
    },
    getOptional: async <T>(statement: string, parameters?: unknown[]) => {
      await nextTurn()
      onStatement(statement)
      return executor.getOptional<T>(statement, parameters)
    },
  })
  return { ...slow(database), writeTransaction: (callback) => database.writeTransaction((transaction) => callback(slow(transaction))) }
}

describe('createLocalExamStore', () => {
  it('asks for the download before an exam that is not on the device (D7)', async () => {
    const { store } = device()
    expect(await store.isDownloaded(VERSION)).toBe(false)
    await expect(store.startAttempt(VERSION, 'mock', null)).rejects.toBeInstanceOf(ExamNotDownloadedError)
  })

  it('lists the catalogue without the content', async () => {
    const { store } = device()
    const formats = await store.listFormats()
    expect(formats).toHaveLength(1)
    expect(formats[0]).toMatchObject({ id: 'format-1', examCount: 1 })
    const published = await store.listPublished('format-1')
    expect(published.map((exam) => exam.versionId)).toEqual([VERSION])
  })

  it('lists only the formats that have a published exam, so a synced format with none stays hidden', async () => {
    const { store, run } = device()
    run(`INSERT INTO exam_formats (id, code, delivery, name) VALUES ('format-2', 'topik_ii', 'computer', 'TOPIK II')`)
    const formats = await store.listFormats()
    expect(formats.map((format) => format.id)).toEqual(['format-1'])
  })

  it('takes a mock exam on the device: start, answer, submit, grade, result', async () => {
    const { store, download, advance, rows } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', null)
    expect(started.attempt).toMatchObject({ mode: 'mock', skill: null, status: 'in_progress', deadlineAt: '2026-11-12T08:02:00.000Z' })
    expect(started.groups.flatMap((group) => group.questions.map((item) => item.number))).toEqual([1, 2])

    expect((await store.startAttempt(VERSION, 'mock', null)).attempt.id).toBe(started.attempt.id)

    advance(5_000)
    expect(await store.saveAnswer(started.attempt.id, 'q1', 1, 4_000)).toBe('saved')
    expect(await store.saveAnswer(started.attempt.id, 'q2', '  seoul ', 3_000)).toBe('saved')
    expect(await store.saveAnswer(started.attempt.id, 'q2', '  seoul ', 1_000)).toBe('saved')
    const reopened = await store.getAttempt(started.attempt.id)
    expect(reopened.answers.map((answer) => [answer.ref, answer.answer, answer.timeMs])).toEqual([
      ['q1', 1, 4_000],
      ['q2', '  seoul ', 3_000],
    ])
    expect(reopened.answers.every((answer) => answer.revealed === null)).toBe(true)

    advance(5_000)
    expect(await store.submitAttempt(started.attempt.id)).toBe('submitted')
    expect(await store.submitAttempt(started.attempt.id)).toBe('submitted')
    expect(await store.saveAnswer(started.attempt.id, 'q1', 2, 1_000)).toBe('closed')

    const result = await store.getResult(started.attempt.id)
    expect(result).toMatchObject({ totalScore: 5, maxScore: 5, correctCount: 2, level: 2, durationMs: 10_000 })
    expect(result.sectionBudgets).toEqual({ listening: 60, reading: 60 })
    expect(result.blueprintVersion).toBe(3)
    expect(result.scaleVersion).toBe(2)
    expect(result.levelBands.toSorted((a, b) => a.level - b.level)).toEqual([{ level: 1, minTotal: 2 }, { level: 2, minTotal: 5 }])
    expect(result.questions.map((item) => item.rightAnswer)).toEqual([1, ['Seoul']])
    expect(result.transcripts).toEqual({ g1: 'audio script' })

    expect(rows(`SELECT status, submitted_at FROM exam_attempts`)).toEqual([{ status: 'submitted', submitted_at: '2026-11-12T08:00:10.000Z' }])
    expect(rows(`SELECT id, user_id, answer FROM exam_attempt_answers ORDER BY id`)).toEqual([
      { id: `${started.attempt.id}:q1`, user_id: USER, answer: '1' },
      { id: `${started.attempt.id}:q2`, user_id: USER, answer: '"  seoul "' },
    ])
    expect(rows(`SELECT id, user_id, scale_id, total_score FROM exam_results`)).toEqual([{ id: started.attempt.id, user_id: USER, scale_id: 'scale-1', total_score: 5 }])

    const history = await store.listMyAttempts()
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({ attemptId: started.attempt.id, examId: EXAM, examTitle: 'TOPIK I test', status: 'submitted', totalScore: 5, answeredCount: 2, questionCount: 2 })
  })

  it('takes a timed mock of one section: its clock and questions, its score without a level, kept out of whole-paper figures', async () => {
    const { store, download, advance } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', 'listening')
    expect(started.attempt).toMatchObject({ mode: 'mock', skill: 'listening', deadlineAt: '2026-11-12T08:01:00.000Z' })
    expect(started.groups.flatMap((group) => group.questions.map((item) => item.ref))).toEqual(['q1'])
    expect((await store.startAttempt(VERSION, 'mock', null)).attempt.id).not.toBe(started.attempt.id)

    await store.saveAnswer(started.attempt.id, 'q1', 1, 1_000)
    advance(1_000)
    expect(await store.submitAttempt(started.attempt.id)).toBe('submitted')
    expect(await store.getResult(started.attempt.id)).toMatchObject({ totalScore: 2, maxScore: 2, questionCount: 1, level: null })

    expect(await store.getProgress('format-1')).toEqual([])
    expect((await store.listPublished('format-1'))[0]?.myBest).toBeNull()
  })

  it('refuses a practice attempt without a section, and an assigned mock of one section', async () => {
    const { store, download } = device()
    download()
    await expect(store.startAttempt(VERSION, 'practice', null)).rejects.toBeInstanceOf(ExamRuleError)
    await expect(store.startAttempt(VERSION, 'mock', 'reading', { id: 'assignment-1', mode: 'mock', opensAt: null })).rejects.toBeInstanceOf(ExamRuleError)
  })

  it('closes a mock attempt past its deadline as expired, at the deadline', async () => {
    const { store, download, advance, rows } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', null)
    await store.saveAnswer(started.attempt.id, 'q1', 1, 1_000)
    advance(120_000 + 11_000)
    const [entry] = await store.listMyAttempts()
    expect(entry).toMatchObject({ status: 'expired' })
    expect(rows(`SELECT submitted_at FROM exam_attempts`)).toEqual([{ submitted_at: started.attempt.deadlineAt }])
    expect(await store.getResult(started.attempt.id)).toMatchObject({ totalScore: 2, level: 1 })
  })

  it('closes an overdue attempt once when two screens read the attempts at the same time', async () => {
    const { store, download, advance, rows } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', null)
    advance(120_000 + 11_000)
    const [mine, published] = await Promise.all([store.listMyAttempts(), store.listPublished('format-1')])
    expect(mine[0]).toMatchObject({ status: 'expired' })
    expect(published).toHaveLength(1)
    expect(rows(`SELECT id FROM exam_results`)).toEqual([{ id: started.attempt.id }])
  })

  it('extends the deadline of an in-progress mock attempt so audio loading time does not cause early expiry', async () => {
    const { store, download, advance } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', 'listening')
    expect(started.attempt.deadlineAt).toBe('2026-11-12T08:01:00.000Z')

    const extended = await store.extendDeadline(started.attempt.id, 20_000)
    expect(extended).toBe('2026-11-12T08:01:20.000Z')

    advance(75_000)
    expect(await store.saveAnswer(started.attempt.id, 'q1', 1, 1_000)).toBe('saved')
    expect(await store.submitAttempt(started.attempt.id)).toBe('submitted')
  })

  it('saves the time spent on a question without touching the answer another tab gave it', async () => {
    const { store, download } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', null)
    expect(await store.saveAnswer(started.attempt.id, 'q1', 2, 1_000)).toBe('saved')

    expect(await store.saveAnswerTime(started.attempt.id, 'q1', 6_000)).toBe('saved')
    expect(await store.saveAnswerTime(started.attempt.id, 'q2', 2_000)).toBe('saved')

    const reopened = await store.getAttempt(started.attempt.id)
    expect(reopened.answers.map((answer) => [answer.ref, answer.answer, answer.timeMs])).toEqual([
      ['q1', 2, 6_000],
      ['q2', null, 2_000],
    ])
  })

  it('puts only the questions answered wrong into the mistake vault, not the ones left blank', async () => {
    const { store, download, rows } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', null)
    expect(await store.saveAnswer(started.attempt.id, 'q1', 2, 1_000)).toBe('saved')
    expect(await store.submitAttempt(started.attempt.id)).toBe('submitted')
    expect(rows(`SELECT question_ref FROM exam_mistake_vault`)).toEqual([{ question_ref: 'q1' }])
  })

  it('raises the deadline to an absolute time once, however often the same audio length is reported', async () => {
    const { store, download, rows } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', 'listening')
    const target = '2026-11-12T08:01:30.000Z'

    const [first, second] = await Promise.all([store.raiseDeadline(started.attempt.id, target), store.raiseDeadline(started.attempt.id, target)])
    expect(first).toBe(target)
    expect(second).toBe(target)
    expect(await store.raiseDeadline(started.attempt.id, '2026-11-12T08:00:30.000Z')).toBe(target)
    expect(rows(`SELECT deadline_at FROM exam_attempts`)).toEqual([{ deadline_at: target }])
  })

  it('checks and locks a practice answer, and gives its key', async () => {
    const { store, download, setKind } = device()
    download()
    setKind('practice')
    const practice = await store.startAttempt(VERSION, 'practice', 'reading')
    expect(practice.groups.map((group) => group.ref)).toEqual(['g2'])
    expect(practice.groups[0]?.questions[0]?.number).toBe(2)

    const checked = await store.checkAnswer(practice.attempt.id, 'q2', 'Busan', 2_000)
    expect(checked).toMatchObject({ status: 'checked', isCorrect: false, rightAnswer: ['Seoul'], explanation: 'capital' })
    expect(await store.checkAnswer(practice.attempt.id, 'q2', 'Seoul', 2_000)).toMatchObject({ isCorrect: false, answer: 'Busan' })
    expect(await store.saveAnswer(practice.attempt.id, 'q2', 'Seoul', 2_000)).toBe('locked')
    await expect(store.saveAnswer(practice.attempt.id, 'q1', 1, 1_000)).rejects.toThrow()

    const reopened = await store.getAttempt(practice.attempt.id)
    expect(reopened.answers[0]).toMatchObject({ checked: true, isCorrect: false, revealed: { rightAnswer: ['Seoul'], explanation: 'capital', transcript: '' } })
  })

  it('refuses to check a mock answer, and discards only a running attempt', async () => {
    const { store, download, rows } = device()
    download()
    const mock = await store.startAttempt(VERSION, 'mock', null)
    const refused = await store.checkAnswer(mock.attempt.id, 'q1', 1, 1_000).catch((error: unknown) => error)
    expect(isRuleViolation(refused)).toBe(true)

    await store.saveAnswer(mock.attempt.id, 'q1', 1, 1_000)
    await store.discardAttempt(mock.attempt.id)
    expect(rows(`SELECT id FROM exam_attempts`)).toEqual([])
    expect(rows(`SELECT id FROM exam_attempt_answers`)).toEqual([])
  })

  it('opens both modes on a test exam, only practice on a practice exam, and keeps an older assignment (TPK-KIND-02 as amended 2026-12-17, 05)', async () => {
    const { store, download, setKind } = device()
    download()
    const onTest = await store.startAttempt(VERSION, 'practice', 'reading')
    expect(onTest.attempt.mode).toBe('practice')
    setKind('practice')
    await expect(store.startAttempt(VERSION, 'mock', null)).rejects.toBeInstanceOf(ExamRuleError)
    expect((await store.startAttempt(VERSION, 'practice', 'reading')).attempt.id).toBe(onTest.attempt.id)
    const assigned = await store.startAttempt(VERSION, 'practice', 'listening', { id: 'assignment-old', mode: 'practice', opensAt: null })
    expect(assigned.attempt.mode).toBe('practice')
  })

  it('keeps the settings chosen at the start on the attempt, with the time limit of its section when timed', async () => {
    const { store, download, rows } = device()
    download()
    const settings = { strictAudio: false, practice: { timed: true, autoSubmit: false, checkEach: false } }
    const started = await store.startAttempt(VERSION, 'practice', 'reading', undefined, settings)
    expect(started.attempt).toMatchObject({ settings, activeMs: 0, timeLimitMs: 60_000, deadlineAt: null })
    expect(rows<{ settings: string }>(`SELECT settings FROM exam_attempts`)[0]?.settings).toBe(
      JSON.stringify({ timed: true, auto_submit: false, check_each: false, strict_audio: false }),
    )
    expect((await store.getAttempt(started.attempt.id)).attempt.settings).toEqual(settings)
  })

  it('has no time limit for an untimed practice, and reads an attempt made before settings as null', async () => {
    const { store, download, run } = device()
    download()
    const untimed = await store.startAttempt(VERSION, 'practice', 'listening', undefined, { strictAudio: false, practice: { timed: false, autoSubmit: false, checkEach: true } })
    expect(untimed.attempt.timeLimitMs).toBeNull()
    run(`UPDATE exam_attempts SET settings = NULL`)
    expect((await store.getAttempt(untimed.attempt.id)).attempt).toMatchObject({ settings: null, timeLimitMs: null })
  })

  it('only grows the time a practice has run, and only while it runs', async () => {
    const { store, download } = device()
    download()
    const started = await store.startAttempt(VERSION, 'practice', 'reading', undefined, { strictAudio: false, practice: { timed: true, autoSubmit: false, checkEach: true } })
    await store.saveActiveTime(started.attempt.id, 5_000)
    await store.saveActiveTime(started.attempt.id, 3_000)
    expect((await store.getAttempt(started.attempt.id)).attempt.activeMs).toBe(5_000)
    expect((await store.listMyAttempts({ state: 'open' }))[0]).toMatchObject({ practiceTimeLeftMs: 55_000 })
    await store.submitAttempt(started.attempt.id)
    expect((await store.getResult(started.attempt.id)).attempt).toMatchObject({ activeMs: 5_000, timeLimitMs: 60_000, settings: { practice: { timed: true } } })
    await store.saveActiveTime(started.attempt.id, 9_000)
    expect((await store.getAttempt(started.attempt.id)).attempt.activeMs).toBe(5_000)
  })

  it('refuses to check an answer when the learner chose no check per question', async () => {
    const { store, download } = device()
    download()
    const started = await store.startAttempt(VERSION, 'practice', 'reading', undefined, { strictAudio: false, practice: { timed: false, autoSubmit: false, checkEach: false } })
    const refused = await store.checkAnswer(started.attempt.id, 'q2', 'Seoul', 1_000).catch((error: unknown) => error)
    expect(isRuleViolation(refused)).toBe(true)
    expect(await store.saveAnswer(started.attempt.id, 'q2', 'Seoul', 1_000)).toBe('saved')
  })

  it('leaves practice out of the best score and trend of a test exam', async () => {
    const { store, download } = device()
    download()
    const practice = await store.startAttempt(VERSION, 'practice', 'reading')
    await store.checkAnswer(practice.attempt.id, 'q2', 'Seoul', 1_000)
    await store.submitAttempt(practice.attempt.id)
    const mock = await store.startAttempt(VERSION, 'mock', 'reading')
    await store.submitAttempt(mock.attempt.id)
    const overview = await store.getOverview(EXAM)
    const reading = overview?.scopes.find((scope) => scope.scope === 'reading')
    expect(reading).toMatchObject({ closed: 1, best: 0 })
    expect(reading?.trend.map((point) => point.attemptId)).toEqual([mock.attempt.id])
  })

  it('does not start a new attempt on a closed exam', async () => {
    const { store, download, run } = device()
    download()
    run(`UPDATE exam_versions SET unpublished_at = '2026-11-10T00:00:00.000Z'`)
    const refused = await store.startAttempt(VERSION, 'mock', null).catch((error: unknown) => error)
    expect(isRuleViolation(refused)).toBe(true)
  })

  it('keeps one open attempt when two tabs start together', async () => {
    const { database, store, download, rows } = device()
    const otherTab = createLocalExamStore(database, USER, () => new Date('2026-11-12T08:00:00.000Z'))
    download()
    const attempts = await Promise.all([store.startAttempt(VERSION, 'mock', null), otherTab.startAttempt(VERSION, 'mock', null)])
    expect(rows('SELECT id FROM exam_attempts WHERE status = ?', 'in_progress')).toHaveLength(1)
    expect(attempts[0].attempt.id).toBe(attempts[1].attempt.id)
  })

  it('keeps one open attempt when the second tab is already reading before the first tab writes', async () => {
    const { database, download, rows } = device()
    download()
    const order: string[] = []
    const tab = (name: string) =>
      createLocalExamStore(
        slowDevice(database, (statement) => order.push(statement === insertExamAttempt.sql ? `${name} writes` : `${name} reads`)),
        USER,
        () => new Date('2026-11-12T08:00:00.000Z'),
      )
    const attempts = await Promise.all([tab('first').startAttempt(VERSION, 'mock', null), tab('second').startAttempt(VERSION, 'mock', null)])
    const firstWrite = order.findIndex((entry) => entry.endsWith('writes'))
    expect(order.slice(0, firstWrite)).toContain('first reads')
    expect(order.slice(0, firstWrite)).toContain('second reads')
    expect(rows('SELECT id FROM exam_attempts WHERE status = ?', 'in_progress')).toHaveLength(1)
    expect(attempts[0].attempt.id).toBe(attempts[1].attempt.id)
  })

  it('keeps a mark per question and removes it when both are empty', async () => {
    const { store, download, rows } = device()
    download()
    const mock = await store.startAttempt(VERSION, 'mock', null)
    await store.setMark(VERSION, 'q1', true, '  listen again ')
    expect(rows(`SELECT id, bookmarked, note FROM exam_question_marks`)).toEqual([{ id: `${USER}:${VERSION}:q1`, bookmarked: 1, note: 'listen again' }])
    expect((await store.getAttempt(mock.attempt.id)).marks).toEqual([{ ref: 'q1', bookmarked: true, note: 'listen again' }])
    await store.setMark(VERSION, 'q1', false, 'still a note')
    expect(rows(`SELECT bookmarked, note FROM exam_question_marks`)).toEqual([{ bookmarked: 0, note: 'still a note' }])
    await store.setMark(VERSION, 'q1', false, ' ')
    expect(rows(`SELECT id FROM exam_question_marks`)).toEqual([])
    await expect(store.setMark(VERSION, 'q9', true, '')).rejects.toThrow()
  })

  it('summarises the history for the home tile, the overview, the progress chart and the marks list', async () => {
    const { store, download, advance, setKind } = device()
    download()
    setKind('practice')
    const running = await store.startAttempt(VERSION, 'practice', 'listening')
    setKind('test')
    const mock = await store.startAttempt(VERSION, 'mock', null)
    await store.saveAnswer(mock.attempt.id, 'q1', 1, 1_000)
    advance(1_000)
    await store.submitAttempt(mock.attempt.id)
    await store.setMark(VERSION, 'q2', true, '')

    const home = await store.readHomeSummary()
    expect(home).toMatchObject({ openExamCount: 1, closedAttemptCount: 1 })
    expect(home.running?.attemptId).toBe(running.attempt.id)

    const overview = await store.getOverview(EXAM)
    expect(overview).not.toBeNull()

    const progress = await store.getProgress('format-1')
    expect(progress).toHaveLength(1)

    const marks = await store.listMyMarks(EXAM)
    expect(marks).toHaveLength(1)
    expect(marks[0]).toMatchObject({ ref: 'q2', number: 2, skill: 'reading', prompt: 'prompt q2', bookmarked: true })
  })

  it('reads readiness from the latest whole mock attempts, the bands of their scale and the question types missed', async () => {
    const { store, download, advance, run } = device()
    download()
    const typed = { ...snapshot, groups: snapshot.groups.map((group) => ({ ...group, instruction: `[1~1] ${group.skill} type` })) }
    run(`UPDATE exam_version_contents SET snapshot = ? WHERE id = ?`, JSON.stringify(typed), VERSION)
    const practice = await store.startAttempt(VERSION, 'practice', 'reading')
    await store.submitAttempt(practice.attempt.id)
    const mock = await store.startAttempt(VERSION, 'mock', null)
    await store.saveAnswer(mock.attempt.id, 'q1', 1, 1_000)
    await store.saveAnswer(mock.attempt.id, 'q2', 'Busan', 1_000)
    advance(1_000)
    await store.submitAttempt(mock.attempt.id)

    const byFormat = await store.readReadiness(['format-1', 'format-9'])
    const readiness = byFormat['format-1']!
    expect(readiness.attempts).toEqual([{ totalScore: 2, maxScore: 5, submittedAt: '2026-11-12T08:00:01.000Z' }])
    expect(readiness.levelBands).toEqual([
      { level: 1, minTotal: 2 },
      { level: 2, minTotal: 5 },
    ])
    expect(readiness.weakGroups.toSorted((a, b) => a.ref.localeCompare(b.ref))).toEqual([
      { ref: 'listening:listening type', skill: 'listening', instruction: 'listening type', focus: '[1~1] listening type', right: 1, total: 1, lostPoints: 0, attempts: 1 },
      { ref: 'reading:reading type', skill: 'reading', instruction: 'reading type', focus: '[1~1] reading type', right: 0, total: 1, lostPoints: 3, attempts: 1 },
    ])
    expect(byFormat['format-9']).toEqual({ attempts: [], levelBands: [], weakGroups: [] })
  })
})

describe('readDownloadSize', () => {
  it('is null until the content is on the device, then counts its bytes', async () => {
    const { database, download } = device()
    expect(await readDownloadSize(database, VERSION)).toBeNull()
    download()
    const bytes = JSON.stringify(snapshot).length + JSON.stringify(keys).length + JSON.stringify({ g1: 'audio script' }).length
    expect(await readDownloadSize(database, VERSION)).toBe(bytes)
  })
})

describe('createDeviceExamBackend', () => {
  async function afterRemoval() {
    const setup = device()
    setup.download()
    const backend = createDeviceExamBackend({ database: setup.database, userId: USER, now: () => new Date('2026-11-12T08:00:00.000Z') })
    const started = await backend.startAttempt(VERSION, 'mock', null)
    await backend.saveAnswer(started.attempt.id, 'q1', 1, 1000)
    await backend.submitAttempt(started.attempt.id)
    for (const table of ['exam_version_contents', 'exam_version_keys', 'exam_version_transcripts']) setup.run(`DELETE FROM ${table}`)
    return { ...setup, attemptId: started.attempt.id }
  }

  it('fetches the content for a while to show a result whose download was removed', async () => {
    const { database, download, attemptId } = await afterRemoval()
    const fetched: string[] = []
    const backend = createDeviceExamBackend({
      database,
      userId: USER,
      fetchContent: async (versionId) => {
        fetched.push(versionId)
        download()
      },
    })
    const result = await backend.getResult(attemptId)
    expect(fetched).toEqual([VERSION])
    expect(result.totalScore).toBe(2)
  })

  it('says the exam is not on the device when it cannot fetch it', async () => {
    const { database, attemptId } = await afterRemoval()
    const backend = createDeviceExamBackend({ database, userId: USER })
    await expect(backend.getResult(attemptId)).rejects.toBeInstanceOf(ExamNotDownloadedError)
    expect((await backend.listMyAttempts()).map((row) => row.attemptId)).toEqual([attemptId])
  })

  it('never fetches to start an attempt: the learner chooses to download first (D7)', async () => {
    const { database } = device()
    let fetches = 0
    const backend = createDeviceExamBackend({ database, userId: USER, fetchContent: async () => void (fetches += 1) })
    await expect(backend.startAttempt(VERSION, 'mock', null)).rejects.toBeInstanceOf(ExamNotDownloadedError)
    expect(fetches).toBe(0)
  })
})

describe('attempts of a class assignment (WBS-EDU-DATA-002)', () => {
  const assignment = { id: 'assignment-1', mode: 'mock' as const, opensAt: '2026-11-12T09:00:00.000Z' }

  it('carries the assignment, keeps it apart from personal attempts and takes the mode it sets', async () => {
    const { store, download, rows } = device('2026-11-12T10:00:00.000Z')
    download()
    const assigned = await store.startAttempt(VERSION, 'mock', null, { ...assignment, attemptId: 'attempt-a' })
    expect(assigned.attempt.id).toBe('attempt-a')
    expect(rows<{ assignment_id: string | null }>('SELECT assignment_id FROM exam_attempts WHERE id = ?', 'attempt-a')).toEqual([{ assignment_id: 'assignment-1' }])

    const personal = await store.startAttempt(VERSION, 'mock', null)
    expect(personal.attempt.id).not.toBe('attempt-a')
    expect((await store.startAttempt(VERSION, 'mock', null, assignment)).attempt.id).toBe('attempt-a')

    await expect(store.startAttempt(VERSION, 'practice', 'reading', assignment)).rejects.toThrow(ExamRuleError)
  })

  it('does not start before the assignment opens by the server time, even when the device clock is past it', async () => {
    const { store, download } = device('2026-11-12T10:00:00.000Z')
    download()
    const early = store.startAttempt(VERSION, 'mock', null, { ...assignment, serverNow: new Date('2026-11-12T08:30:00.000Z') })
    await expect(early).rejects.toMatchObject({ code: ASSIGNMENT_NOT_OPEN })
    const { store: other, download: downloadOther } = device('2026-11-12T08:30:00.000Z')
    downloadOther()
    await expect(other.startAttempt(VERSION, 'mock', null, assignment)).rejects.toMatchObject({ code: ASSIGNMENT_NOT_OPEN })
  })

  it('runs an assignment pinned to a version that stopped taking new personal attempts (E25)', async () => {
    const { store, download, run } = device('2026-11-12T10:00:00.000Z')
    download()
    run(`UPDATE exam_versions SET unpublished_at = '2026-11-12T09:30:00.000Z' WHERE id = ?`, VERSION)
    await expect(store.startAttempt(VERSION, 'mock', null)).rejects.toThrow(ExamRuleError)
    await expect(store.startAttempt(VERSION, 'mock', null, assignment)).resolves.toMatchObject({ attempt: { status: 'in_progress' } })
  })

  it('registers online first, starts offline all the same, and the server time then holds against the device clock', async () => {
    const { database, download, rows } = device('2026-11-12T10:00:00.000Z')
    download()
    let monotonic = 0
    const serverClock = createServerClock(() => monotonic)
    const registered: string[] = []
    let online = true
    const backend = createDeviceExamBackend({
      database,
      userId: USER,
      now: () => new Date('2026-11-12T10:00:00.000Z'),
      serverClock,
      registerAttempt: async (attemptId, assignmentId) => {
        if (!online) throw new TypeError('Failed to fetch')
        registered.push(`${attemptId}:${assignmentId}`)
        return { registeredAt: '2026-11-12T08:00:00.000Z', note: assignmentId === 'early' ? 'not_open' : null }
      },
    })

    await expect(backend.startAttempt(VERSION, 'mock', null, { id: 'early', mode: 'mock', opensAt: '2026-11-12T09:00:00.000Z' })).rejects.toMatchObject({
      code: ASSIGNMENT_NOT_OPEN,
    })
    online = false
    monotonic += 30 * 60_000
    await expect(backend.startAttempt(VERSION, 'mock', null, { id: 'later', mode: 'mock', opensAt: '2026-11-12T09:00:00.000Z' })).rejects.toMatchObject({
      code: ASSIGNMENT_NOT_OPEN,
    })

    monotonic += 40 * 60_000
    const started = await backend.startAttempt(VERSION, 'mock', null, { id: 'later', mode: 'mock', opensAt: '2026-11-12T09:00:00.000Z' })
    expect(rows<{ assignment_id: string }>('SELECT assignment_id FROM exam_attempts WHERE id = ?', started.attempt.id)).toEqual([{ assignment_id: 'later' }])

    online = true
    const { database: second, download: downloadSecond } = device('2026-11-12T10:00:00.000Z')
    downloadSecond()
    const onlineBackend = createDeviceExamBackend({
      database: second,
      userId: USER,
      serverClock: createServerClock(() => 0),
      registerAttempt: async (attemptId, assignmentId) => {
        registered.push(`${attemptId}:${assignmentId}`)
        return { registeredAt: '2026-11-12T10:00:00.000Z', note: null }
      },
    })
    const onlineAttempt = await onlineBackend.startAttempt(VERSION, 'mock', null, { id: 'open', mode: 'mock', opensAt: null })
    expect(registered).toContain(`${onlineAttempt.attempt.id}:open`)
  })

  it('throws ExamNotDownloadedError on saveAnswer when index is evicted and refetches via device backend', async () => {
    const { database, store, download, run } = device()
    download()
    const attempt = await store.startAttempt(VERSION, 'mock', null)
    run('DELETE FROM exam_version_index WHERE version_id = ?', VERSION)
    run('DELETE FROM exam_version_contents WHERE id = ?', VERSION)
    await expect(store.saveAnswer(attempt.attempt.id, 'q1', 1, 1000)).rejects.toBeInstanceOf(ExamNotDownloadedError)
    const refetched: string[] = []
    const backend = createDeviceExamBackend({
      database,
      userId: USER,
      now: () => new Date('2026-11-12T08:00:00.000Z'),
      fetchContent: async (versionId) => {
        refetched.push(versionId)
        run(
          `INSERT INTO exam_version_index (id, version_id, ref, number, skill, group_ref, type, points) VALUES
           ('i1', ?1, 'q1', 1, 'listening', 'g1', 'mcq', 2), ('i2', ?1, 'q2', 2, 'reading', 'g2', 'fill', 3)`,
          VERSION,
        )
        run(`INSERT INTO exam_version_contents (id, snapshot) VALUES (?1, ?2)`, VERSION, JSON.stringify(snapshot))
      },
    })
    expect(await backend.saveAnswer(attempt.attempt.id, 'q1', 1, 1000)).toBe('saved')
    expect(refetched).toEqual([VERSION])
  })

  it('caps fill answers to 200 characters and keeps checked answers intact under concurrent saveAnswer', async () => {
    const { store, download, rows, setKind } = device()
    download()
    setKind('practice')
    const reading = await store.startAttempt(VERSION, 'practice', 'reading')
    const longText = 'a'.repeat(250)
    await store.saveAnswer(reading.attempt.id, 'q2', longText, 500)
    const stored = rows<{ answer: string }>('SELECT answer FROM exam_attempt_answers WHERE attempt_id = ? AND question_ref = ?', reading.attempt.id, 'q2')
    expect(JSON.parse(stored[0]?.answer ?? '""')).toHaveLength(200)

    const listening = await store.startAttempt(VERSION, 'practice', 'listening')
    const [checked, raced] = await Promise.all([
      store.checkAnswer(listening.attempt.id, 'q1', 1, 1000),
      store.saveAnswer(listening.attempt.id, 'q1', 2, 1200),
    ])
    expect(checked.status).toBe('checked')
    expect(raced).toBe('locked')
    const after = rows<{ answer: string; checked_at: string | null; is_correct: number | null }>(
      'SELECT answer, checked_at, is_correct FROM exam_attempt_answers WHERE attempt_id = ? AND question_ref = ?',
      listening.attempt.id,
      'q1',
    )
    expect(after[0]?.checked_at).not.toBeNull()
    expect(after[0]?.is_correct).toBe(1)
  })

  it('withholds group transcript until every question in the group is checked and honors first_number offset', async () => {
    const { store, download, run, setKind } = device()
    download()
    const multiSnapshot = {
      sections: [{ skill: 'listening', position: 1, question_count: 2, duration_seconds: 60, max_score: 4, first_number: 31 }],
      groups: [
        { ref: 'g1', skill: 'listening', kind: 'audio', body: '', media: null, position: 1, questions: [question('q1', 'mcq', 2), question('q1b', 'mcq', 2)] },
      ],
    }
    run(`UPDATE exam_version_contents SET snapshot = ? WHERE id = ?`, JSON.stringify(multiSnapshot), VERSION)
    run(`UPDATE exam_version_keys SET keys = ? WHERE id = ?`, JSON.stringify({ q1: { correct: 1, explanation: 'one' }, q1b: { correct: 2, explanation: 'two' } }), VERSION)
    run(`INSERT INTO exam_version_index (id, version_id, ref, number, skill, group_ref, type, points) VALUES ('i1b', ?, 'q1b', 32, 'listening', 'g1', 'mcq', 2)`, VERSION)
    setKind('practice')
    const practice = await store.startAttempt(VERSION, 'practice', 'listening')
    expect(practice.groups[0]?.questions.map((item) => item.number)).toEqual([31, 32])

    const first = await store.checkAnswer(practice.attempt.id, 'q1', 1, 500)
    expect(first.status).toBe('checked')
    if (first.status === 'checked') expect(first.transcript).toBe('')

    const second = await store.checkAnswer(practice.attempt.id, 'q1b', 2, 500)
    expect(second.status).toBe('checked')
    if (second.status === 'checked') expect(second.transcript).toBe('audio script')
  })

  it('refuses starting an assigned attempt when server registration returns a non-null note', async () => {
    const { database, download } = device()
    download()
    const backend = createDeviceExamBackend({
      database,
      userId: USER,
      now: () => new Date('2026-11-12T08:00:00.000Z'),
      registerAttempt: async () => ({ registeredAt: '2026-11-12T08:00:00.000Z', note: 'revoked' }),
    })
    await expect(backend.startAttempt(VERSION, 'mock', null, { id: 'assign-revoked', mode: 'mock', opensAt: null })).rejects.toBeInstanceOf(ExamRuleError)
  })

  it('never uses ON CONFLICT in exam SQLite statements (PowerSync views reject UPSERT)', () => {
    for (const [name, stmt] of Object.entries(sqlStatements)) {
      expect(stmt.sql, `${name} must not use ON CONFLICT on PowerSync views`).not.toMatch(/\bON\s+CONFLICT\b/i)
    }
  })

  it('extends deadline even when audio finished loading past grace and refuses discarding counted assignments', async () => {
    const { store, download, advance, run } = device()
    download()
    const attempt = await store.startAttempt(VERSION, 'mock', null)
    advance(135_000)
    const extended = await store.extendDeadline(attempt.attempt.id, 30_000)
    expect(extended).toBe('2026-11-12T08:02:30.000Z')
    run(`UPDATE exam_attempts SET assignment_status = 'counted' WHERE id = ?`, attempt.attempt.id)
    await expect(store.discardAttempt(attempt.attempt.id)).rejects.toBeInstanceOf(ExamRuleError)
  })

  it('persists and restores lastQuestionRef and audioPositions across reload and clears them on submit', async () => {
    const { store, download } = device()
    download()
    const started = await store.startAttempt(VERSION, 'mock', null)
    expect(started.attempt.lastQuestionRef).toBeNull()
    expect(started.attempt.audioPositions).toEqual({})

    await store.saveResumeState(started.attempt.id, 'q2', { 'media-1': 142.5 })
    const resumed = await store.getAttempt(started.attempt.id)
    expect(resumed.attempt.lastQuestionRef).toBe('q2')
    expect(resumed.attempt.audioPositions).toEqual({ 'media-1': 142.5 })

    await store.submitAttempt(started.attempt.id)
    const closed = await store.getAttempt(started.attempt.id)
    expect(closed.attempt.lastQuestionRef).toBeNull()
    expect(closed.attempt.audioPositions).toEqual({})
  })

  it('serializes concurrent setMark writes for the same question without duplicate rows', async () => {
    const { store, download, database } = device()
    download()
    await store.startAttempt(VERSION, 'mock', null)
    await Promise.all([
      store.setMark(VERSION, 'q1', true, 'first'),
      store.setMark(VERSION, 'q1', true, 'second'),
    ])
    const rows = await database.getAll<{ note: string | null }>('SELECT note FROM exam_question_marks WHERE version_id = ? AND question_ref = ?', [VERSION, 'q1'])
    expect(rows).toEqual([{ note: 'second' }])
  })
})
