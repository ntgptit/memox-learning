import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'

const USER = 'user-1'
const database = new LiveSqliteTestDatabase(localSchemaSql())

vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'user-1' } } } }) }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => database }))

const { useMicroSprint } = await import('./use-micro-sprint')
const { listMistakeVault, recordAttemptMistakes } = await import('../data/exam-mistake-store')

const NOW = new Date('2026-12-16T00:00:00.000Z')
const now = () => NOW

const question = (ref: string, number: number) => ({ ref, number, type: 'mcq', prompt: ref, points: 2, media: null, options: [1, 2].map((position) => ({ position, body: `o${position}`, media: null })) })
const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
run(`INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, exam, sections) VALUES ('v1', 'e1', 1, 's1', 3, 6, 60, '2026-11-01', ?, '[]')`, JSON.stringify({ code: 'T', title: 'Exam' }))
run(
  `INSERT INTO exam_version_contents (id, snapshot) VALUES ('v1', ?)`,
  JSON.stringify({ sections: [], groups: [{ ref: 'g1', skill: 'reading', kind: 'passage', body: 'text', media: null, instruction: 'Choose.', questions: [question('q1', 1), question('q2', 2), question('q3', 3)] }] }),
)
run(`INSERT INTO exam_version_keys (id, keys) VALUES ('v1', ?)`, JSON.stringify({ q1: { correct: 1 }, q2: { correct: 2 }, q3: { correct: 1 } }))

describe('useMicroSprint', () => {
  it('builds an offline sprint with vault questions first and updates the vault as answers are checked', async () => {
    await recordAttemptMistakes(database, USER, 'e1', 'v1', [{ questionRef: 'q2', skill: 'reading' }], '2026-12-10T00:00:00.000Z')
    const { result } = renderHook(() => useMicroSprint({ count: 3 }, now))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.steps).toHaveLength(3)
    expect(result.current.current?.step.question.ref).toBe('q2')
    expect(result.current.current?.reason).toBe('due_mistake')

    act(() => result.current.select(2))
    let correct: boolean | null = null
    act(() => {
      correct = result.current.check()
    })
    expect(correct).toBe(true)
    await waitFor(async () => expect((await listMistakeVault(database, USER)).find((entry) => entry.questionRef === 'q2')?.box).toBe(2))

    const other = result.current.steps.findIndex((step) => step.mistakeId === null)
    act(() => result.current.goTo(other))
    const wrongValue = result.current.current?.rightAnswer === 1 ? 2 : 1
    act(() => result.current.select(wrongValue))
    act(() => {
      result.current.check()
    })
    await waitFor(async () => expect(await listMistakeVault(database, USER)).toHaveLength(2))
    expect(result.current.summary).toMatchObject({ total: 3, answered: 2, correct: 1, mistakesReviewed: 1, mistakesCorrect: 1 })

    act(() => result.current.reload())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.summary.answered).toBe(0)
    expect(result.current.steps.filter((step) => step.mistakeId !== null)).toHaveLength(2)
  })

  it('runs a drill of exact refs in order and reports a version that is not on the device', async () => {
    const { result, rerender } = renderHook(({ versionId }: { versionId: string }) => useMicroSprint({ versionId, refs: ['q3', 'q1'] }, now), { initialProps: { versionId: 'v1' } })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.targetMissing).toBe(false)
    expect(result.current.steps.map((step) => step.step.question.ref)).toEqual(['q3', 'q1'])
    rerender({ versionId: 'v-gone' })
    await waitFor(() => expect(result.current.targetMissing).toBe(true))
    expect(result.current.status).toBe('empty')
    expect(result.current.steps).toEqual([])
  })
})

