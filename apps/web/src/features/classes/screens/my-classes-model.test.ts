import { describe, expect, it } from 'vitest'

import type { MyAssignment } from '../data/assignment-rpc'
import type { MyClass } from '../data/class-rpc'

import { myClassesModel } from './my-classes-model'

const now = new Date('2026-12-09T08:00:00')
const lan: MyClass = { id: 'c1', name: 'Lớp Sơ cấp 2A', teacherName: 'cô Lan', joinedAt: '', archivedAt: null, showStudentList: false, illustrationKey: null }
const minh: MyClass = { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', teacherName: null, joinedAt: '', archivedAt: null, showStudentList: false, illustrationKey: null }
const old: MyClass = { ...lan, id: 'c3', name: 'Lớp cũ', archivedAt: '2026-11-01' }
const assignment = (patch: Partial<MyAssignment>): MyAssignment => ({
  id: 'a',
  classId: 'c1',
  className: 'Lớp Sơ cấp 2A',
  versionId: 'v',
  examId: 'e',
  examTitle: 'Đề',
  mode: 'practice',
  opensAt: null,
  dueAt: null,
  maxAttempts: 3,
  gradingPolicy: 'highest',
  status: 'open',
  countedAttempts: 0,
  attemptsLeft: 3,
  score: null,
  ...patch,
})

describe('myClassesModel (S34)', () => {
  it('puts the first assignment to do in the dark block with the count to do, and lists the others after it: to do nearest first, then what is not open (ST-C-MY-CLASSES-LOADED)', () => {
    const items = [
      assignment({ id: 'late', classId: 'c2', className: minh.name, dueAt: '2026-12-11T10:00:00' }),
      assignment({ id: 'soon', dueAt: '2026-12-09T21:00:00' }),
      assignment({ id: 'locked', status: 'scheduled', opensAt: '2026-12-14T08:00:00' }),
      assignment({ id: 'done', countedAttempts: 1, attemptsLeft: 2 }),
    ]
    const { stage, rows } = myClassesModel([lan, minh], items, now)
    expect(stage.kind).toBe('todo')
    if (stage.kind !== 'todo') return
    expect([stage.row.id, stage.row.due.kind, stage.row.className, stage.row.teacher, stage.todoCount]).toEqual(['soon', 'today', lan.name, 'cô Lan', 2])
    expect(rows.map((row) => [row.id, row.kind, row.due.kind, row.className, row.teacher])).toEqual([
      ['late', 'todo', 'weekday', minh.name, null],
      ['locked', 'notOpen', 'opens', lan.name, 'cô Lan'],
    ])
    expect(rows[1]?.tileAt).toBe('2026-12-14T08:00:00')
  })

  it('says nothing is left to do when no assignment is to do, and never puts one not open yet in the dark block (ST-C-MY-CLASSES-CLEAR, -NOT-OPEN)', () => {
    const items = [assignment({ id: 'locked', status: 'scheduled', opensAt: '2026-12-14T08:00:00' }), assignment({ id: 'done', countedAttempts: 1, attemptsLeft: 2 })]
    const { stage, rows } = myClassesModel([lan], items, now)
    expect(stage).toEqual({ kind: 'clear' })
    expect(rows.map((row) => [row.id, row.kind])).toEqual([['locked', 'notOpen']])
    expect(myClassesModel([lan], [], now).stage).toEqual({ kind: 'clear' })
  })

  it('makes one ticket per class still running, with its mark and next assignment', () => {
    const { tickets } = myClassesModel([lan, minh, old], [assignment({ id: 'soon', examTitle: 'Đề luyện tập 05', dueAt: '2026-12-09T21:00:00' })], now)
    expect(tickets.map((ticket) => [ticket.id, ticket.mark, ticket.next?.title ?? null])).toEqual([
      ['c1', '2A', 'Đề luyện tập 05'],
      ['c2', 'LT', null],
    ])
  })
})
