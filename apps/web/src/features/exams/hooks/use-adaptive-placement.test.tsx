import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'

const database = new LiveSqliteTestDatabase(localSchemaSql())

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => database }))

const { useAdaptivePlacement } = await import('./use-adaptive-placement')

const question = (ref: string, number: number) => ({ ref, number, type: 'mcq', prompt: ref, points: 2, media: null, options: [1, 2].map((position) => ({ position, body: `o${position}`, media: null })) })
const refs = (prefix: string, count: number, start: number) => Array.from({ length: count }, (_, index) => question(`${prefix}${start + index}`, start + index))
const listening = refs('q', 8, 1)
const reading = refs('q', 8, 9)
const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
run(`INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, exam, sections) VALUES ('v1', 'e1', 1, 's1', 16, 32, 60, '2026-11-01', ?, '[]')`, JSON.stringify({ code: 'T', title: 'Exam' }))
run(
  `INSERT INTO exam_version_contents (id, snapshot) VALUES ('v1', ?)`,
  JSON.stringify({ sections: [], groups: [
    { ref: 'g1', skill: 'listening', kind: 'audio', body: '', media: null, instruction: 'Listen.', questions: listening },
    { ref: 'g2', skill: 'reading', kind: 'passage', body: 'text', media: null, instruction: 'Read.', questions: reading },
  ] }),
)
run(`INSERT INTO exam_version_keys (id, keys) VALUES ('v1', ?)`, JSON.stringify(Object.fromEntries([...listening, ...reading].map((entry) => [entry.ref, { correct: 1 }]))))
run(`INSERT INTO exam_version_transcripts (id, transcripts) VALUES ('v1', ?)`, JSON.stringify({ g1: '남자: 안녕하세요.' }))

const SCALE = { maxScore: 100, levelBands: [{ level: 1, minTotal: 0 }, { level: 2, minTotal: 50 }] }

describe('useAdaptivePlacement', () => {
  it('runs an adaptive test on the downloaded questions, alternating skills, until it is confident, then reports', async () => {
    const { result } = renderHook(() => useAdaptivePlacement(SCALE))
    await waitFor(() => expect(result.current.status).toBe('running'))
    expect(result.current.poolSize).toBe(16)
    expect(result.current.durationSeconds).toBe(600)
    const skills: string[] = []
    for (let step = 0; step < 20 && result.current.status === 'running'; step += 1) {
      const item = result.current.current
      if (item === null) break
      skills.push(item.skill)
      act(() => result.current.select(step % 4 === 3 ? 2 : 1))
      act(() => {
        result.current.check()
      })
      expect(result.current.answer.checked).toBe(true)
      act(() => result.current.next())
    }
    expect(result.current.status).toBe('complete')
    expect(result.current.responses).toHaveLength(12)
    expect(skills.filter((skill) => skill === 'listening')).toHaveLength(6)
    expect(new Set(result.current.responses.map((response) => response.ref)).size).toBe(12)
    expect(result.current.report).toMatchObject({ answered: 12, correct: 9, confidence: 0.75 })
    expect(result.current.report?.recommendedPath).toHaveLength(7)
    expect(result.current.report?.estimatedLevel).toBe(2)

    act(() => result.current.restart())
    await waitFor(() => expect(result.current.status).toBe('running'))
    expect(result.current.responses).toHaveLength(0)
  })

  it('lets the learner stop early and ignores a check before an answer', async () => {
    const { result } = renderHook(() => useAdaptivePlacement(null))
    await waitFor(() => expect(result.current.status).toBe('running'))
    let checked: boolean | null = true
    act(() => {
      checked = result.current.check()
    })
    expect(checked).toBeNull()
    act(() => result.current.select(1))
    act(() => {
      result.current.check()
    })
    act(() => result.current.finish())
    expect(result.current.status).toBe('complete')
    expect(result.current.report).toMatchObject({ answered: 1, estimatedLevel: null })
  })

  it('places on the chosen papers only and starts over when the chosen papers change', async () => {
    const { result, rerender } = renderHook(({ versions }: { versions: readonly string[] | null }) => useAdaptivePlacement(SCALE, versions), { initialProps: { versions: ['v1'] as readonly string[] | null } })
    await waitFor(() => expect(result.current.status).toBe('running'))
    expect(result.current.poolSize).toBe(16)
    const item = result.current.current
    if (item === null) throw new Error('no item')
    act(() => result.current.select(1))
    act(() => {
      result.current.check()
    })
    expect(result.current.responses).toHaveLength(1)
    rerender({ versions: ['v-other'] })
    await waitFor(() => expect(result.current.status).toBe('empty'))
    expect(result.current.responses).toHaveLength(0)
    rerender({ versions: null })
    await waitFor(() => expect(result.current.status).toBe('running'))
    expect(result.current.responses).toHaveLength(0)
  })
})

