import { describe, expect, it } from 'vitest'

import { assignmentsToShow, dueOf, dueToneOf, rowDateOf, type DueOf } from './my-classes-page'

type Item = Parameters<typeof assignmentsToShow>[0][number]

const item = (overrides: Partial<Item> = {}): Item => ({ status: 'open', countedAttempts: 0, attemptsLeft: null, mode: 'practice', dueAt: null, opensAt: null, ...overrides })

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).toISOString()
const NOW = new Date(2026, 11, 9, 10, 0)

describe('assignmentsToShow', () => {
  it('lists what is still to do (nearest due first, no due date last), then what is not open yet (soonest opening first), and nothing else', () => {
    const items = [
      item({ status: 'scheduled', opensAt: at(2026, 12, 20) }),
      item({ dueAt: at(2026, 12, 12) }),
      item({ countedAttempts: 1, dueAt: at(2026, 12, 10) }),
      item({ status: 'closed' }),
      item({ status: 'revoked' }),
      item(),
      item({ status: 'overdue', dueAt: at(2026, 12, 8) }),
      item({ status: 'scheduled', opensAt: at(2026, 12, 14) }),
    ]
    expect(assignmentsToShow(items)).toEqual([
      { item: items[6], kind: 'todo' },
      { item: items[1], kind: 'todo' },
      { item: items[5], kind: 'todo' },
      { item: items[7], kind: 'notOpen' },
      { item: items[0], kind: 'notOpen' },
    ])
  })

  it('is empty when every assignment is done or gone', () => {
    expect(assignmentsToShow([item({ countedAttempts: 1 }), item({ status: 'closed' })])).toEqual([])
  })
})

describe('dueOf', () => {
  it('says when an assignment not open yet opens, whatever its due date', () => {
    expect(dueOf(item({ status: 'scheduled', opensAt: at(2026, 12, 14, 8), dueAt: at(2026, 12, 20) }), NOW)).toEqual({ kind: 'opens', at: at(2026, 12, 14, 8) })
  })

  it('has no due when there is none (and a scheduled one without an opening time says nothing either)', () => {
    expect(dueOf(item(), NOW)).toEqual({ kind: 'none' })
    expect(dueOf(item({ status: 'scheduled' }), NOW)).toEqual({ kind: 'none' })
  })

  it('is overdue once the due time has passed or the server says so', () => {
    expect(dueOf(item({ dueAt: at(2026, 12, 9, 9) }), NOW)).toEqual({ kind: 'overdue', at: at(2026, 12, 9, 9) })
    expect(dueOf(item({ status: 'overdue', dueAt: at(2026, 12, 9, 23) }), NOW)).toEqual({ kind: 'overdue', at: at(2026, 12, 9, 23) })
  })

  it('is due today with its time, then on a weekday within the coming week, then on a date', () => {
    expect(dueOf(item({ dueAt: at(2026, 12, 9, 21) }), NOW)).toEqual({ kind: 'today', at: at(2026, 12, 9, 21) })
    expect(dueOf(item({ dueAt: at(2026, 12, 11, 23, 59) }), NOW)).toEqual({ kind: 'weekday', at: at(2026, 12, 11, 23, 59) })
    expect(dueOf(item({ dueAt: at(2026, 12, 15, 12) }), NOW)).toEqual({ kind: 'weekday', at: at(2026, 12, 15, 12) })
    expect(dueOf(item({ dueAt: at(2026, 12, 16, 12) }), NOW)).toEqual({ kind: 'date', at: at(2026, 12, 16, 12) })
  })
})

describe('dueToneOf', () => {
  it('marks today and overdue as soon, a locked one as locked, the rest as later', () => {
    const tones = (['today', 'overdue', 'opens', 'weekday', 'date', 'none'] as const).map((kind) => dueToneOf({ kind, at: '' } as DueOf))
    expect(tones).toEqual(['soon', 'soon', 'locked', 'later', 'later', 'later'])
  })
})

describe('rowDateOf', () => {
  it('is the opening date of one not open yet, the due date otherwise, null for neither', () => {
    expect(rowDateOf(item({ status: 'scheduled', opensAt: 'o', dueAt: 'd' }))).toBe('o')
    expect(rowDateOf(item({ opensAt: 'o', dueAt: 'd' }))).toBe('d')
    expect(rowDateOf(item())).toBeNull()
  })
})
