import { act } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'
import { renderHook } from '@testing-library/react'
import type { ReactElement } from 'react'
import { TeachClassScreen } from './teach-class-screen'
import { MyClassScreen } from './my-class-screen'
import { AssignExamFlow } from './assign-exam-flow'
import { useAssignmentActions } from './use-assignment-actions'
import { ClassError } from '../data/class-rpc'
import { type ClassNameSheetProps } from './class-name-sheet'
import { TeachClassView } from '../ui/teach-class-view'
import { MyClassView } from '../ui/my-class-view'
import { AssignExamSheet } from '../ui/assign-exam-sheet'

vi.mock('../ui/teach-class-view', () => ({ TeachClassView: vi.fn(() => null) }))
vi.mock('../ui/my-class-view', () => ({ MyClassView: vi.fn(() => null) }))
vi.mock('../ui/assign-exam-sheet', () => ({ AssignExamSheet: vi.fn(() => null) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast }) }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => online }))
vi.mock('@/shared/hooks/use-frame-title', () => ({ useFrameTitle: vi.fn() }))
vi.mock('@/shared/hooks/use-clipboard', () => ({ useClipboard: () => ({ copy }) }))
vi.mock('@/infrastructure/supabase/use-server-read', () => ({ useServerRead: (read: (db: object) => Promise<unknown>, what: string) => { reads.set(what, read); return sources[what] } }))
vi.mock('../hooks/use-my-assignments', () => ({ useMyAssignments: () => assignments, useClassAssignments: () => assignments }))
vi.mock('../hooks/use-my-classes', () => ({ useMyClasses: () => classes }))
vi.mock('./invite-links-flow', () => ({ InviteLinksFlow: vi.fn() }))
vi.mock('./class-name-sheet', () => ({ ClassNameSheet: vi.fn() }))
vi.mock('@/shared/hooks/use-t', () => ({ useT: () => (key: string) => key }))
const change = vi.hoisted(() => vi.fn())
vi.mock('../data/class-rpc', async original => ({
  ...await original<typeof import('../data/class-rpc')>(),
  getClass: change, listClassMembers: change, listClassRoster: change, renameClassWithIllustration: change,
  setShowStudentList: change, setJoinCodeEnabled: change, setClassArchived: change, removeClassMember: change,
  rotateJoinCode: change, leaveClass: change,
}))
vi.mock('../data/assignment-rpc', () => ({ createClassAssignment: change, revokeClassAssignment: change, setAssignmentTargets: change, decidePendingAttempt: change, setAssignmentGradingPolicy: change }))

const teacher = () => vi.mocked(TeachClassView).mock.calls.at(-1)![0]
const learner = () => vi.mocked(MyClassView).mock.calls.at(-1)![0]
const sheet = () => vi.mocked(AssignExamSheet).mock.calls.at(-1)![0]

const run = async (action: () => unknown) => act(async () => { await action() })
const reads = new Map<string, (db: object) => Promise<unknown>>()
let client: object | null = {}
let online = true
const toast = vi.fn()
const copy = vi.fn()
const joinedAt = '2026-01-01'
const klass = { id: 'c', name: 'Class', joinCode: 'ABCD1234', joinCodeEnabled: true, archivedAt: null, showStudentList: true, joinedAt }
const rows = ['open', 'closed', 'scheduled', 'revoked'].map((status, i) => ({
  status, classId: 'c', examTitle: i ? 'Exam' : null, dueAt: null, opensAt: null, countedAttempts: 0, attemptsLeft: null,
  score: i ? { totalScore: 2, maxScore: 3 } : null, assignedCount: 1, doneCount: 2,
}))
const source = (value: unknown) => ({ state: { status: 'loading', value }, reload: vi.fn() })
const current = source(null)
const members = source([{ displayName: null, joinedAt }, { displayName: 'An', joinedAt }])
const assignments = source(rows)
const classes = source([])
const sources: Record<string, ReturnType<typeof source>> = {
  'the class': current, 'the class members': members, 'the class roster': members,
  'the assignable exams': source([{ versionId: 'v', mode: 'mock' }]),
}

it('handles unavailable classes, then coordinates teacher actions and targeted reloads', async () => {
  change.mockResolvedValue(undefined)
  const show = () => <TeachClassScreen classId="c" readExams={vi.fn()} />
  const { rerender } = renderWithIntl(show())
  expect(teacher().status).toBe('loading')
  teacher().onCopy()
  expect(copy).not.toHaveBeenCalled()
  const read = reads.get('the class')!
  for (const kind of ['not-allowed', 'no-class'] as const) {
    change.mockRejectedValueOnce(new ClassError(kind, null))
    expect(await read({})).toBeNull()
  }
  change.mockRejectedValueOnce(new Error('failed'))
  await expect(read({})).rejects.toThrow('failed')
  current.state.status = 'error'
  for (online of [false, true]) {
    rerender(show())
    expect(teacher().status).toBe(online ? 'error' : 'offline')
  }
  current.state.status = 'ready'
  rerender(show())
  expect(teacher().status).toBe('notFound')
  current.state.value = klass
  members.state = { ...members.state, status: 'ready' }
  assignments.state = { ...assignments.state, status: 'ready' }
  rerender(show())
  expect(teacher().members.rows).toHaveLength(2)
  expect(teacher().assignments.rows.map(row => row.kind)).toEqual(['open', 'closed', 'scheduled', 'revoked'])
  expect(teacher().assignments.rows[0]?.left).toBe(0)
  await run(teacher().onCopy)
  expect(copy).toHaveBeenCalledWith(klass.joinCode)
  await run(teacher().onToggleCode)
  expect(change).toHaveBeenLastCalledWith(client, 'c', false)
  await run(teacher().onUnarchive)
  for (const showList of [true, false]) await run(() => teacher().onShowListChange(showList))
  teacher().confirm.onConfirm()
  for (const value of [{ kind: 'rotate' }, { kind: 'archive' }, { kind: 'remove', userId: 'u', name: 'An' }] as const) {
    act(() => teacher().confirm.onChange(value))
    await run(teacher().confirm.onConfirm)
    expect(teacher().confirm.value).toBeNull()
  }
  expect(members.reload).toHaveBeenCalledTimes(1)
  expect(change).toHaveBeenLastCalledWith(client, 'c', 'u')
  for (const error of [new ClassError('archived', null), new ClassError('not-allowed', null), new Error()]) {
    change.mockRejectedValueOnce(error)
    await run(teacher().onToggleCode)
    expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'error' }))
  }
  act(teacher().onInvite)
  act(teacher().onAssign)
  act(teacher().onRename)
  const fragment = teacher().sheets as ReactElement<{ children: ReactElement<ClassNameSheetProps>[] }>
  const rename = fragment.props.children[2]!.props
  expect(rename.open).toBe(true)
  await rename.onSave('New', 1)
  expect(change).toHaveBeenLastCalledWith(client, 'c', 'New', 1, null)
  client = null
  await expect(rename.onSave('Other', null)).rejects.toThrow('no client')
  client = {}
})

it('respects roster visibility and leaves only after the request succeeds', async () => {
  change.mockResolvedValue(undefined)
  const left = vi.fn()
  const show = () => <MyClassScreen classId="c" onLeft={left} />
  assignments.state.status = 'loading'
  classes.state.status = 'loading'
  const { rerender } = renderWithIntl(show())
  expect(learner().mates.status).toBe('hidden')
  assignments.state = { ...assignments.state, status: 'ready' }
  for (const status of ['error', 'ready']) {
    classes.state.status = status
    rerender(show())
    expect(learner().status).toBe(status === 'error' ? 'error' : 'notFound')
  }
  learner().onRetry()
  expect(classes.reload).toHaveBeenCalled()
  classes.state.value = [klass]
  for (const status of ['loading', 'error', 'ready']) {
    members.state.status = status
    rerender(show())
    expect(learner().mates.status).toBe(status)
  }
  expect(learner().mates).toMatchObject({ names: ['?', 'An'] })
  expect(learner().rows.map(row => row.score)).toContain('2/3')
  act(() => learner().leave.onOpenChange(true))
  change.mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  await run(learner().leave.onConfirm)
  expect(left).not.toHaveBeenCalled()
  expect(learner().leave.open).toBe(true)
  await run(learner().leave.onConfirm)
  expect(left).toHaveBeenCalledOnce()
})

it('applies the selected mode and targets and allows retry after refusal', async () => {
  const given = vi.fn()
  sources['the assignable exams']!.state.status = 'ready'
  renderWithIntl(<AssignExamFlow open classId="c" onOpenChange={vi.fn()} readExams={vi.fn()} members={[]} onGiven={given} />)
  sheet().onGive()
  act(() => sheet().onVersionChange('v'))
  expect(sheet().form.mode).toBe('mock')
  act(() => sheet().onTargetsChange(new Set(['u'])))
  change.mockRejectedValueOnce(new ClassError('not-allowed', null)).mockResolvedValue(undefined)
  await run(sheet().onGive)
  expect(sheet().error).toBeTruthy()
  act(() => sheet().onFormChange(sheet().form))
  await run(sheet().onGive)
  expect(change).toHaveBeenLastCalledWith(client, 'c', 'v', 'mock', expect.objectContaining({ targets: ['u'] }))
  expect(given).toHaveBeenCalledOnce()
})

it('reloads assignment results only on success and distinguishes exhausted slots', async () => {
  const reload = vi.fn()
  const { result } = renderHook(() => useAssignmentActions('a', reload))
  const actions = [
    () => result.current.decide('id', 'count'), () => result.current.revoke(),
    () => result.current.saveTargets(['u']), () => result.current.policy('highest'),
  ]
  client = null
  for (const action of actions) await run(action)
  client = {}
  for (const action of actions) {
    change.mockRejectedValueOnce(new Error())
    await run(action)
  }
  expect(reload).not.toHaveBeenCalled()
  expect(result.current.targetsError).toBeTruthy()
  act(result.current.clearTargetsError)
  change.mockResolvedValue({ outcome: 'counted' })
  for (const action of actions) await run(action)
  expect(reload).toHaveBeenCalledTimes(4)
  change.mockResolvedValue({ outcome: 'personal' })
  await run(actions[0]!)
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'info' }))
  await run(() => result.current.decide('id', 'personal'))
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'success' }))
})
