import { describe, expect, it } from 'vitest'

import { assignmentSummaryOf, classAssignmentsOf, classmateStripOf, rowEndOf, type ClassPageAssignment } from './my-class-page'

const now = new Date(2026, 11, 9, 9)

const item = (overrides: Partial<ClassPageAssignment> & { id: string }): ClassPageAssignment => ({
  classId: 'c1',
  status: 'open',
  mode: 'practice',
  dueAt: null,
  opensAt: null,
  countedAttempts: 0,
  attemptsLeft: null,
  ...overrides,
})

describe('rowEndOf', () => {
  it('says what the learner does with the assignment: do it, look at the attempts, look back, wait, or nothing', () => {
    expect(rowEndOf(item({ id: 'a' }))).toEqual({ kind: 'todo' })
    expect(rowEndOf(item({ id: 'a', status: 'overdue' }))).toEqual({ kind: 'todo' })
    expect(rowEndOf(item({ id: 'a', countedAttempts: 2, attemptsLeft: 1 }))).toEqual({ kind: 'attempts', count: 2 })
    expect(rowEndOf(item({ id: 'a', countedAttempts: 1, attemptsLeft: 0 }))).toEqual({ kind: 'done' })
    expect(rowEndOf(item({ id: 'a', mode: 'mock', countedAttempts: 1, attemptsLeft: 1 }))).toEqual({ kind: 'done' })
    expect(rowEndOf(item({ id: 'a', status: 'scheduled', opensAt: '2026-12-14T01:00:00Z' }))).toEqual({ kind: 'notOpen' })
  })

  it('does not offer "Làm bài" for an assignment that closed with nothing counted', () => {
    expect(rowEndOf(item({ id: 'a', status: 'closed' }))).toEqual({ kind: 'closed' })
    expect(rowEndOf(item({ id: 'a', status: 'closed', countedAttempts: 1, attemptsLeft: 0 }))).toEqual({ kind: 'done' })
  })
})

describe('classAssignmentsOf', () => {
  it('keeps only the class, to do first (nearest due first, no due date last), then attempts, done, closed, and not open last', () => {
    const rows = classAssignmentsOf('c1', [
      item({ id: 'later', dueAt: '2026-12-20T00:00:00Z' }),
      item({ id: 'other', classId: 'c2', dueAt: '2026-12-10T00:00:00Z' }),
      item({ id: 'notOpen', status: 'scheduled', opensAt: '2026-12-14T01:00:00Z' }),
      item({ id: 'done', countedAttempts: 1, attemptsLeft: 0, dueAt: '2026-12-03T00:00:00Z' }),
      item({ id: 'soon', dueAt: '2026-12-09T14:00:00Z' }),
      item({ id: 'attempts', mode: 'practice', countedAttempts: 2, attemptsLeft: 1, dueAt: '2026-12-05T00:00:00Z' }),
      item({ id: 'closed', status: 'closed', dueAt: '2026-11-01T00:00:00Z' }),
      item({ id: 'noDue' }),
    ])
    expect(rows.map((row) => row.item.id)).toEqual(['soon', 'later', 'noDue', 'attempts', 'done', 'closed', 'notOpen'])
    expect(rows.map((row) => row.end.kind)).toEqual(['todo', 'todo', 'todo', 'attempts', 'done', 'closed', 'notOpen'])
  })

  it('puts the done ones with the latest due date first, and the not-open ones by when they open', () => {
    const rows = classAssignmentsOf('c1', [
      item({ id: 'old', countedAttempts: 1, attemptsLeft: 0, dueAt: '2026-11-01T00:00:00Z' }),
      item({ id: 'recent', countedAttempts: 1, attemptsLeft: 0, dueAt: '2026-12-03T00:00:00Z' }),
      item({ id: 'later', status: 'scheduled', opensAt: '2026-12-20T00:00:00Z' }),
      item({ id: 'sooner', status: 'scheduled', opensAt: '2026-12-14T00:00:00Z' }),
    ])
    expect(rows.map((row) => row.item.id)).toEqual(['recent', 'old', 'sooner', 'later'])
  })

  it('puts undated closed assignments last, preserving their relative order', () => {
    const rows = classAssignmentsOf('c1', [
      item({ id: 'first', status: 'closed' }),
      item({ id: 'dated', status: 'closed', dueAt: now.toISOString() }),
      item({ id: 'last', status: 'closed' }),
    ])
    expect(rows.map(({ item }) => item.id)).toEqual(['dated', 'first', 'last'])
  })

  it('is empty for a class with no assignment', () => {
    expect(classAssignmentsOf('c1', [item({ id: 'x', classId: 'c2' })])).toEqual([])
  })
})

describe('assignmentSummaryOf', () => {
  it('counts the assignments and those to do, with the due time of the first one to do', () => {
    const dueAt = new Date(2026, 11, 9, 17).toISOString()
    const rows = classAssignmentsOf('c1', [
      item({ id: 'a', dueAt }),
      item({ id: 'b', countedAttempts: 1, attemptsLeft: 0 }),
      item({ id: 'c', status: 'scheduled', opensAt: '2026-12-14T01:00:00Z' }),
      item({ id: 'd', countedAttempts: 2, attemptsLeft: 1 }),
    ])
    expect(assignmentSummaryOf(rows, now)).toEqual({ total: 4, todo: 1, next: { kind: 'today', at: dueAt } })
  })

  it('has no due time when the first one to do has no due date, and none to do when everything is done', () => {
    expect(assignmentSummaryOf(classAssignmentsOf('c1', [item({ id: 'a' })]), now)).toEqual({ total: 1, todo: 1, next: { kind: 'none' } })
    expect(assignmentSummaryOf(classAssignmentsOf('c1', [item({ id: 'a', countedAttempts: 1, attemptsLeft: 0 })]), now)).toEqual({ total: 1, todo: 0, next: null })
    expect(assignmentSummaryOf([], now)).toEqual({ total: 0, todo: 0, next: null })
  })
})

describe('classmateStripOf', () => {
  const mates = (names: (string | null)[]) => names.map((displayName, index) => ({ userId: `u${index}`, displayName }))

  it('draws one letter per classmate up to five, in capitals', () => {
    expect(classmateStripOf(mates(['Hà', 'tuấn', 'Nam']))).toEqual({ letters: ['H', 'T', 'N'], more: null })
    expect(classmateStripOf(mates(['a', 'b', 'c', 'd', 'e']))).toEqual({ letters: ['A', 'B', 'C', 'D', 'E'], more: null })
  })

  it('draws four letters and the rest as "+n" when there are more than five', () => {
    expect(classmateStripOf(mates(['a', 'b', 'c', 'd', 'e', 'f', 'g']))).toEqual({ letters: ['A', 'B', 'C', 'D'], more: '+3' })
  })

  it('takes the first syllable of a Korean name and a placeholder for a missing name', () => {
    expect(classmateStripOf(mates(['한나', null]))).toEqual({ letters: ['한', '?'], more: null })
  })

  it('is empty for no classmate', () => {
    expect(classmateStripOf([])).toEqual({ letters: [], more: null })
  })
})
