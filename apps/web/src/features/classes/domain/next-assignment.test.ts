import { describe, expect, it } from 'vitest'

import { nextAssignmentOf, type NextAssignmentCandidate } from './next-assignment'

describe('nextAssignmentOf', () => {
  const make = (over: Partial<NextAssignmentCandidate & { id: string }>): NextAssignmentCandidate & { id: string } => ({ id: 'a', classId: 'c1', dueAt: null, status: 'open', countedAttempts: 0, attemptsLeft: null, ...over })

  it('takes the earliest due date, a dateless one last, and skips what is done, closed, revoked or out of attempts', () => {
    const list = [
      make({ id: 'none', dueAt: null }),
      make({ id: 'late', dueAt: '2026-12-01T00:00:00Z' }),
      make({ id: 'soon', dueAt: '2026-11-24T00:00:00Z' }),
      make({ id: 'done', dueAt: '2026-11-20T00:00:00Z', countedAttempts: 1 }),
      make({ id: 'closed', dueAt: '2026-11-19T00:00:00Z', status: 'closed' }),
      make({ id: 'revoked', dueAt: '2026-11-19T00:00:00Z', status: 'revoked' }),
      make({ id: 'noattempts', dueAt: '2026-11-19T00:00:00Z', attemptsLeft: 0 }),
      make({ id: 'other', classId: 'c2', dueAt: '2026-11-18T00:00:00Z' }),
    ]
    expect(nextAssignmentOf('c1', list)?.id).toBe('soon')
    expect(nextAssignmentOf('c1', list.filter((item) => item.id === 'none'))?.id).toBe('none')
    expect(nextAssignmentOf('c3', list)).toBeNull()
  })
})
