import type { DueOf } from '../domain/my-classes-page'

export interface TeachAssignmentRow {
  id: string
  title: string
  kind: 'open' | 'scheduled' | 'closed' | 'revoked'
  due: DueOf
  done: number
  pending: number
  left: number
}

export interface TeachMemberRow {
  userId: string
  name: string
  initials: string
  joinedOn: string
}

export type TeachConfirm = { kind: 'rotate' } | { kind: 'archive' } | { kind: 'remove'; userId: string; name: string }
