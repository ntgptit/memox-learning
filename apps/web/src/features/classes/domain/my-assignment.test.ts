import { describe, expect, it } from 'vitest'

import { standingOf, toDo } from './my-assignment'

const item = (overrides: Partial<Parameters<typeof standingOf>[0] & { dueAt: string | null }> = {}) => ({ status: 'open' as const, countedAttempts: 0, attemptsLeft: null, mode: 'practice' as const, dueAt: null, ...overrides })

describe('standingOf', () => {
  it('says not open before anything else, then to do, done, or the attempts counted', () => {
    expect(standingOf(item({ status: 'scheduled', countedAttempts: 2 }))).toEqual({ kind: 'notOpen' })
    expect(standingOf(item())).toEqual({ kind: 'todo' })
    expect(standingOf(item({ countedAttempts: 1, mode: 'mock' }))).toEqual({ kind: 'done' })
    expect(standingOf(item({ countedAttempts: 2, attemptsLeft: 0 }))).toEqual({ kind: 'done' })
    expect(standingOf(item({ countedAttempts: 2, attemptsLeft: 1 }))).toEqual({ kind: 'attempts', count: 2 })
  })
})

describe('toDo', () => {
  it('keeps open and overdue assignments with no counted attempt, the nearest due date first and no due date last', () => {
    const items = [item({ status: 'scheduled' }), item({ dueAt: '2026-11-20T00:00:00Z' }), item({ countedAttempts: 1 }), item({ status: 'closed' }), item(), item({ status: 'overdue', dueAt: '2026-11-12T00:00:00Z' })]
    expect(toDo(items)).toEqual([items[5], items[1], items[4]])
  })
})
