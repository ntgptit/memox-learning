import type { MyAssignment } from '../data/assignment-rpc'
import type { MyClass } from '../data/class-rpc'
import { classMark } from '../domain/class-mark'
import { assignmentsToShow, dueOf, rowDateOf } from '../domain/my-classes-page'
import { nextAssignmentOf } from '../domain/next-assignment'
import type { MyAssignmentRow, MyClassTicketItem } from '../ui/my-classes-view'

export function myClassesModel(classes: readonly MyClass[], assignments: readonly MyAssignment[], now: Date): { rows: MyAssignmentRow[]; tickets: MyClassTicketItem[] } {
  const current = classes.filter((item) => item.archivedAt === null)
  const teacherOf = new Map(current.map((item) => [item.id, item.teacherName]))
  const rows = assignmentsToShow(assignments).map(({ item, kind }) => ({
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
  return { rows, tickets }
}
