export interface NextAssignmentCandidate {
  classId: string
  status: string
  dueAt: string | null
  countedAttempts: number
  attemptsLeft: number | null
}

export function nextAssignmentOf<T extends NextAssignmentCandidate>(classId: string, assignments: readonly T[]): T | null {
  const todo = assignments.filter(
    (item) => item.classId === classId && item.status !== 'scheduled' && item.status !== 'closed' && item.status !== 'revoked' && item.countedAttempts === 0 && item.attemptsLeft !== 0,
  )
  const sorted = [...todo].sort((a, b) => (a.dueAt === null ? 1 : 0) - (b.dueAt === null ? 1 : 0) || (a.dueAt ?? '').localeCompare(b.dueAt ?? ''))
  return sorted[0] ?? null
}
