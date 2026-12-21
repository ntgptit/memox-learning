import { addDays } from 'date-fns/addDays'
import { isBefore } from 'date-fns/isBefore'
import { isSameDay } from 'date-fns/isSameDay'
import { startOfDay } from 'date-fns/startOfDay'

import { toDo } from './my-assignment'

interface ShownAssignment {
  status: 'open' | 'scheduled' | 'overdue' | 'closed' | 'revoked'
  countedAttempts: number
  attemptsLeft: number | null
  mode: 'practice' | 'mock'
  dueAt: string | null
  opensAt: string | null
}

export interface AssignmentToShow<T> {
  item: T
  kind: 'todo' | 'notOpen'
}

const WEEKDAY_SPAN_DAYS = 7

export function assignmentsToShow<T extends ShownAssignment>(items: readonly T[]): AssignmentToShow<T>[] {
  const opens = (item: T) => (item.opensAt === null ? Number.POSITIVE_INFINITY : Date.parse(item.opensAt))
  const notOpen = items.filter((item) => item.status === 'scheduled').sort((left, right) => opens(left) - opens(right))
  return [...toDo(items).map((item) => ({ item, kind: 'todo' as const })), ...notOpen.map((item) => ({ item, kind: 'notOpen' as const }))]
}

export type DueOf =
  | { kind: 'opens'; at: string }
  | { kind: 'overdue'; at: string }
  | { kind: 'today'; at: string }
  | { kind: 'weekday'; at: string }
  | { kind: 'date'; at: string }
  | { kind: 'none' }

export function dueOf(item: Pick<ShownAssignment, 'status' | 'dueAt' | 'opensAt'>, now: Date): DueOf {
  if (item.status === 'scheduled') return item.opensAt === null ? { kind: 'none' } : { kind: 'opens', at: item.opensAt }
  if (item.dueAt === null) return { kind: 'none' }
  const due = new Date(item.dueAt)
  if (item.status === 'overdue' || isBefore(due, now)) return { kind: 'overdue', at: item.dueAt }
  if (isSameDay(due, now)) return { kind: 'today', at: item.dueAt }
  if (isBefore(due, addDays(startOfDay(now), WEEKDAY_SPAN_DAYS))) return { kind: 'weekday', at: item.dueAt }
  return { kind: 'date', at: item.dueAt }
}

export function dueToneOf(due: DueOf): 'soon' | 'later' | 'locked' {
  if (due.kind === 'today' || due.kind === 'overdue') return 'soon'
  if (due.kind === 'opens') return 'locked'
  return 'later'
}

export function rowDateOf(item: Pick<ShownAssignment, 'status' | 'dueAt' | 'opensAt'>): string | null {
  return item.status === 'scheduled' ? item.opensAt : item.dueAt
}
