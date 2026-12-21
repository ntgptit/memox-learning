export type MyAssignmentStanding = { kind: 'notOpen' } | { kind: 'todo' } | { kind: 'done' } | { kind: 'attempts'; count: number }

interface Standing {
  status: 'open' | 'scheduled' | 'overdue' | 'closed' | 'revoked'
  countedAttempts: number
  attemptsLeft: number | null
  mode: 'practice' | 'mock'
}

export function standingOf(item: Standing): MyAssignmentStanding {
  if (item.status === 'scheduled') return { kind: 'notOpen' }
  if (item.countedAttempts === 0) return { kind: 'todo' }
  if (item.attemptsLeft === 0 || item.mode === 'mock') return { kind: 'done' }
  return { kind: 'attempts', count: item.countedAttempts }
}

export function toDo<T extends Standing & { dueAt: string | null }>(items: readonly T[]): T[] {
  const due = (item: T) => (item.dueAt === null ? Number.POSITIVE_INFINITY : Date.parse(item.dueAt))
  return items.filter((item) => (item.status === 'open' || item.status === 'overdue') && item.countedAttempts === 0).sort((left, right) => due(left) - due(right))
}
