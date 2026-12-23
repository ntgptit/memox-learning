import type { AssignmentMode } from '../data/assignment-rpc'
import type { DueOf } from '../domain/my-classes-page'

export interface MyAssignmentRow {
  id: string
  examId: string
  title: string
  className: string
  teacher: string | null
  mode: AssignmentMode
  attemptsLeft: number | null
  kind: 'todo' | 'notOpen'
  due: DueOf
  tileAt: string | null
}

export interface MyClassTicketItem {
  id: string
  name: string
  teacher: string | null
  mark: string
  next: { title: string; due: DueOf } | null
}

export type MyClassesStage = { kind: 'todo'; row: MyAssignmentRow; todoCount: number } | { kind: 'clear' }
