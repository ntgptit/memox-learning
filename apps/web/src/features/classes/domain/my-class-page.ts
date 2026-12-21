import { leadingSyllable } from '@/shared/lib/leading-syllable'

import { dueOf, type DueOf } from './my-classes-page'
import { standingOf } from './my-assignment'

export interface ClassPageAssignment {
  id: string
  classId: string
  status: 'open' | 'scheduled' | 'overdue' | 'closed' | 'revoked'
  mode: 'practice' | 'mock'
  dueAt: string | null
  opensAt: string | null
  countedAttempts: number
  attemptsLeft: number | null
}

export type RowEnd = { kind: 'todo' } | { kind: 'attempts'; count: number } | { kind: 'done' } | { kind: 'notOpen' } | { kind: 'closed' }

export interface ClassRow<T> {
  item: T
  end: RowEnd
}

export function rowEndOf(item: ClassPageAssignment): RowEnd {
  if (item.status === 'scheduled') return { kind: 'notOpen' }
  if (item.status === 'closed' && item.countedAttempts === 0) return { kind: 'closed' }
  const standing = standingOf(item)
  return standing.kind === 'attempts' ? { kind: 'attempts', count: standing.count } : { kind: standing.kind }
}

const GROUP_ORDER: Record<RowEnd['kind'], number> = { todo: 0, attempts: 1, done: 2, closed: 3, notOpen: 4 }

const instant = (at: string | null) => (at === null ? Number.POSITIVE_INFINITY : Date.parse(at))

function withinGroup(kind: RowEnd['kind'], left: ClassPageAssignment, right: ClassPageAssignment): number {
  if (kind === 'notOpen') return instant(left.opensAt) - instant(right.opensAt)
  if (kind === 'done' || kind === 'closed') {
    const [a, b] = [left.dueAt, right.dueAt]
    if (a === null || b === null) return (a === null ? 1 : 0) - (b === null ? 1 : 0)
    return Date.parse(b) - Date.parse(a)
  }
  return instant(left.dueAt) - instant(right.dueAt)
}

export function classAssignmentsOf<T extends ClassPageAssignment>(classId: string, items: readonly T[]): ClassRow<T>[] {
  return items
    .filter((item) => item.classId === classId)
    .map((item) => ({ item, end: rowEndOf(item) }))
    .sort((left, right) => GROUP_ORDER[left.end.kind] - GROUP_ORDER[right.end.kind] || withinGroup(left.end.kind, left.item, right.item))
}

export interface AssignmentSummary {
  total: number
  todo: number
  next: DueOf | null
}

export function assignmentSummaryOf<T extends ClassPageAssignment>(rows: readonly ClassRow<T>[], now: Date): AssignmentSummary {
  const todo = rows.filter((row) => row.end.kind === 'todo')
  const first = todo[0]
  return { total: rows.length, todo: todo.length, next: first === undefined ? null : dueOf(first.item, now) }
}

export interface ClassCompletion {
  totalCount: number
  doneCount: number
  todoCount: number
  progressPercent: number
}

export function classCompletionOf(rows: readonly { end: RowEnd }[]): ClassCompletion {
  const totalCount = rows.length
  const doneCount = rows.filter((row) => row.end.kind === 'done' || row.end.kind === 'attempts').length
  const todoCount = rows.filter((row) => row.end.kind === 'todo').length
  const progressPercent = totalCount === 0 ? 0 : Math.round((doneCount * 100) / totalCount)
  return { totalCount, doneCount, todoCount, progressPercent }
}

const STRIP_MAX = 5
const STRIP_SHOWN_WHEN_MORE = 4

export interface ClassmateStrip {
  letters: string[]
  more: string | null
}

export function classmateStripOf(mates: readonly { displayName: string | null }[]): ClassmateStrip {
  const shown = mates.length <= STRIP_MAX ? mates.length : STRIP_SHOWN_WHEN_MORE
  const letters = mates.slice(0, shown).map((mate) => (mate.displayName === null ? '' : leadingSyllable(mate.displayName)) || '?')
  return { letters, more: mates.length > shown ? `+${mates.length - shown}` : null }
}
