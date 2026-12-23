import type { MyAssignment } from '../data/assignment-rpc'
import type { MyClass } from '../data/class-rpc'
import { classMark } from '../domain/class-mark'
import { assignmentsToShow, dueOf, rowDateOf } from '../domain/my-classes-page'
import { nextAssignmentOf } from '../domain/next-assignment'
import type { MyAssignmentRow, MyClassesStage, MyClassTicketItem } from '../ui/my-classes-types'

export interface MyClassesModel {
  stage: MyClassesStage
  rows: MyAssignmentRow[]
  tickets: MyClassTicketItem[]
}

export const EMPTY_MY_CLASSES_MODEL: MyClassesModel = { stage: { kind: 'clear' }, rows: [], tickets: [] }

export function myClassesModel(classes: readonly MyClass[], assignments: readonly MyAssignment[], now: Date): MyClassesModel {
  const current = classes.filter((item) => item.archivedAt === null)
  const teacherOf = new Map(current.map((item) => [item.id, item.teacherName]))
  const shown: MyAssignmentRow[] = assignmentsToShow(assignments).map(({ item, kind }) => ({
    id: item.id,
    examId: item.examId,
    title: item.examTitle ?? '',
    className: item.className,
    teacher: teacherOf.get(item.classId) ?? null,
    mode: item.mode,
    attemptsLeft: item.attemptsLeft,
    kind,
    due: dueOf(item, now),
    tileAt: rowDateOf(item),
  }))
  const first = shown.find((row) => row.kind === 'todo')
  const stage: MyClassesStage = first === undefined ? { kind: 'clear' } : { kind: 'todo', row: first, todoCount: shown.filter((row) => row.kind === 'todo').length }
  const tickets = current.map((item) => {
    const next = nextAssignmentOf(item.id, assignments)
    return {
      id: item.id,
      name: item.name,
      teacher: item.teacherName,
      mark: classMark(item.name),
      next: next === null ? null : { title: next.examTitle ?? '', due: dueOf(next, now) },
    }
  })
  return { stage, rows: shown.filter((row) => row !== first), tickets }
}
