import { act, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'

import { ExamAttemptScreen } from './exam-attempt-screen'
import { storeQueue, loadQueue } from '../domain/answer-queue'
import { ExamNotDownloadedError } from '../data/exam-local-store'
import { ExamAttemptView } from '../ui/exam-attempt-view'
import { AttemptKeys } from '../hooks/attempt-keys'

vi.mock('../ui/exam-attempt-view', () => ({ ExamAttemptView: vi.fn(() => null) }))
vi.mock('../hooks/attempt-keys', () => ({ AttemptKeys: vi.fn(() => null) }))
vi.mock('../hooks/use-exam-backend', () => ({ useExamBackend: () => backend }))
vi.mock('../hooks/use-exam-preferences', () => ({ useExamPreferences: () => ({ preferences: { audioRate: 1, autoAdvance }, save: preference }) }))
vi.mock('../hooks/use-media-urls', () => ({ useMediaRead: () => ({ status: 'ready', urls: { m: 'audio' } }) }))
vi.mock('../hooks/use-exam-device', () => ({ useExamDevice: (attemptId: string | null, regained: () => void) => { Object.assign(device, { asked: attemptId, regained }); return device } }))
vi.mock('@/shared/hooks/use-leave-guard', () => ({ useLeaveGuard: (dirty: () => boolean) => { guard.dirty = dirty; return guard } }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => online }))

const view = () => vi.mocked(ExamAttemptView).mock.calls.at(-1)![0]
const keys = () => vi.mocked(AttemptKeys).mock.calls.at(-1)![0]

const backend = {
  getAttempt: vi.fn(), saveAnswer: vi.fn(), saveAnswerTime: vi.fn(), checkAnswer: vi.fn(), setMark: vi.fn(),
  submitAttempt: vi.fn(), saveActiveTime: vi.fn(), extendDeadline: vi.fn().mockResolvedValue(undefined),
}
const device = { taken: false, checking: false, retry: vi.fn(), asked: null as string | null, regained: () => undefined }
const guard = { blocked: false, dirty: () => false, stay: vi.fn(), leave: vi.fn() }
const preference = vi.fn()
const navigate = vi.fn()
let online = true
let autoAdvance = false
const step = (ref: string) => ({ ref, number: Number(ref), type: 'mcq', options: [1, 2], media: null })
const attempt = { status: 'in_progress', mode: 'practice', skill: 'reading', versionId: 'v', examId: 'e', trial: true, deadlineAt: null }
const payload = {
  attempt, exam: { title: 'Sample' }, serverNow: new Date().toISOString(), answers: [], marks: [],
  groups: [
    { ref: 'g', media: null, questions: [step('1')] },
    { ref: 'h', showTogether: true, media: { id: 'm', kind: 'audio' }, questions: [step('2'), step('3')] },
  ],
}
const checked = { status: 'checked', answer: 2, isCorrect: true, correct: 2, explanation: 'why', transcript: 'text' }
const mount = () => renderWithIntl(<ExamAttemptScreen attemptId="a" onNavigate={navigate} />)
const ready = () => waitFor(() => expect(view().status).toBe('ready'))
const run = async (action: () => void) => act(async () => { action() })

beforeEach(() => {
  vi.clearAllMocks()
  online = true
  autoAdvance = false
  guard.blocked = false
  device.taken = false
  storeQueue(localStorage, 'a', [])
  backend.getAttempt.mockResolvedValue(payload)
  backend.saveAnswer.mockResolvedValue('saved')
  backend.saveAnswerTime.mockResolvedValue('saved')
  backend.saveActiveTime.mockResolvedValue(undefined)
  backend.submitAttempt.mockResolvedValue('submitted')
  backend.checkAnswer.mockResolvedValue(checked)
})

it('retries missing content and distinguishes other loading errors', async () => {
  backend.getAttempt.mockRejectedValueOnce(new ExamNotDownloadedError('v')).mockRejectedValueOnce(new Error())
  mount()
  view().onExitConfirmed()
  view().onAnswer(1)
  view().onToggleBookmark()
  await view().onSaveNote('')
  expect(navigate).toHaveBeenCalledWith({ to: '/exams' }, true)
  await waitFor(() => expect(view().errorReason).toBe('not-downloaded'))
  act(() => view().onRetry!())
  await waitFor(() => expect(view().errorReason).toBe('failed'))
  act(() => view().onRetry!())
  await ready()
  expect(view().top.title).toBe('Sample')
  expect(view().unanswered).toBe(3)
})

it('reveals only checked answers, locks them, and handles grouped audio and marks', async () => {
  mount()
  await ready()
  expect(view().question?.revealed).toBeNull()
  await run(() => view().onCheck())
  await run(() => view().onCheck('missing'))
  expect(backend.checkAnswer).not.toHaveBeenCalled()
  await run(() => keys().onDigit(3))
  expect(backend.saveAnswer).not.toHaveBeenCalled()
  await run(() => keys().onDigit(2))
  expect(view().cells[0]?.state).toBe('answered')
  backend.checkAnswer.mockRejectedValueOnce(new Error())
  await run(() => view().onCheck())
  expect(view().checkError).toBeTruthy()
  await run(() => keys().onPrimary())
  expect(view().question).toMatchObject({ checked: true, revealed: { explanation: 'why' } })
  await run(() => view().onAnswer(1))
  expect(view().question?.answer).toBe(2)
  await run(() => keys().onPrimary())
  expect(view().questions).toHaveLength(2)
  expect(view().audio?.src).toBe('audio')
  act(() => view().audio!.onStatusChange!('ready'))
  view().menu.audio!.onToggleAutoplay()
  view().menu.audio!.rate!.onNext()
  expect(view().menu.autoAdvance).toBeNull()
  expect(preference).toHaveBeenCalledTimes(2)
  await run(() => view().onAnswer(1, '3'))
  backend.checkAnswer.mockResolvedValueOnce({ ...checked, isCorrect: false })
  await run(() => view().onCheck('3'))
  expect(view().cells.map(cell => cell.state)).toEqual(['right', 'empty', 'wrong'])
  await run(() => view().onToggleBookmark('3'))
  await act(async () => view().onSaveNote(' explanation ', '3'))
  expect(backend.setMark).toHaveBeenLastCalledWith('v', '3', true, 'explanation')
  backend.setMark.mockRejectedValueOnce(new Error())
  await run(() => keys().onFlag())
  expect(view().checkError).toBeTruthy()
  await run(() => keys().onPrevious())
  expect(view().index).toBe(0)
  await run(() => keys().onNext())
  await run(() => view().onPrevious!())
  await run(() => view().onNext!())
  act(() => keys().onExit())
  expect(view().confirm).toBe('exit')
  view().onExitConfirmed()
  expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ params: { examId: 'e' } }), true)
})

it('restores queued edits without overwriting a checked answer', async () => {
  storeQueue(localStorage, 'a', [{ ref: '1', answer: 2, timeMs: 10 }, { ref: '2', answer: 1, timeMs: 20 }])
  backend.getAttempt.mockResolvedValue({ ...payload, answers: [{ ref: '1', answer: 1, checked: true, isCorrect: true, timeMs: 30 }] })
  backend.saveAnswer.mockResolvedValueOnce('locked')
  mount()
  await ready()
  expect(view().index).toBe(2)
  expect(backend.saveAnswer.mock.calls).toEqual([['a', '2', 1, 20]])
  expect(loadQueue(localStorage, 'a')).toEqual([])
  act(() => view().onGoTo(-1))
  act(() => view().onGoTo(3))
  act(() => view().onGoTo(2))
  expect(view().index).toBe(2)
})

it('keeps unsent edits, blocks submission and retries on reconnect', async () => {
  online = false
  backend.saveAnswer.mockRejectedValue(new Error('offline'))
  mount()
  await ready()
  await run(() => view().onAnswer(1))
  await waitFor(() => expect(view().save.status).toBe('unsaved'))
  expect(loadQueue(localStorage, 'a')).toMatchObject([{ ref: '1', answer: 1 }])
  await run(() => view().onSubmitConfirmed())
  expect(backend.submitAttempt).not.toHaveBeenCalled()
  expect(view().submitError).toBeTruthy()
  backend.saveAnswer.mockResolvedValue('saved')
  online = true
  await run(() => window.dispatchEvent(new Event('online')))
  expect(loadQueue(localStorage, 'a')).toEqual([])
  await run(() => view().onSubmitConfirmed())
  expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ params: { attemptId: 'a' } }), true)
})

it.each(['closed', 'expired', 'submitted', 'check'])('leaves the attempt once closed by %s', async status => {
  if (status === 'submitted') backend.getAttempt.mockResolvedValue({ ...payload, attempt: { ...attempt, status, mode: 'mock', trial: false } })
  else if (status === 'check') backend.checkAnswer.mockResolvedValue({ status: 'closed' })
  else backend.saveAnswer.mockResolvedValue(status)
  mount()
  await ready()
  await run(() => view().onAnswer(2))
  await run(() => view().onCheck())
  await run(() => view().onSubmitConfirmed())
  expect(navigate).toHaveBeenCalledTimes(1)
  expect(backend.submitAttempt).not.toHaveBeenCalled()
})

it('answers by digit like a click: auto-advances in mock and skips a struck-out option', async () => {
  autoAdvance = true
  backend.getAttempt.mockResolvedValue({ ...payload, attempt: { ...attempt, mode: 'mock', trial: false, deadlineAt: new Date(Date.now() + 3_600_000).toISOString() }, groups: [{ ref: 'g', media: null, questions: [step('1'), step('2')] }] })
  mount()
  await ready()
  act(() => view().annotations!.onToggleEliminated('1', 2))
  await run(() => keys().onDigit(2))
  expect(view().cells[0]?.state).toBe('empty')
  await run(() => keys().onDigit(1))
  expect(view().cells[0]?.state).toBe('answered')
  await waitFor(() => expect(view().index).toBe(1))
})

it('auto-advances inside a pair shown together to its unanswered question, and leaves the pair after the second answer', async () => {
  autoAdvance = true
  backend.getAttempt.mockResolvedValue({ ...payload, attempt: { ...attempt, mode: 'mock', trial: false, deadlineAt: new Date(Date.now() + 3_600_000).toISOString() }, groups: [
    { ref: 'g', showTogether: true, media: null, questions: [step('1'), step('2')] },
    { ref: 'h', media: null, questions: [step('3')] },
  ] })
  mount()
  await ready()
  await run(() => view().onAnswer(1, '1'))
  await waitFor(() => expect(view().index).toBe(1))
  expect(view().questions?.map((item) => item.step.question.ref)).toEqual(['1', '2'])
  await run(() => view().onAnswer(2, '2'))
  await waitFor(() => expect(view().index).toBe(2))
  expect(view().questions).toBeUndefined()
})

it('moving to another question saves only its time, so an answer given in another tab is not overwritten', async () => {
  backend.getAttempt.mockResolvedValue({ ...payload, answers: [{ ref: '1', answer: 1, timeMs: 500, checked: false, isCorrect: null, revealed: null }] })
  mount()
  await ready()
  expect(view().index).toBe(1)
  await run(() => keys().onPrevious())
  await run(() => keys().onNext())
  await waitFor(() => expect(backend.saveAnswerTime).toHaveBeenCalledWith('a', '1', expect.any(Number)))
  expect(backend.saveAnswer).not.toHaveBeenCalled()
})

it('saves the practice time used before it submits, so the result keeps the time over the limit', async () => {
  const order: string[] = []
  backend.saveActiveTime.mockImplementation(async () => void order.push('time'))
  backend.submitAttempt.mockImplementation(async () => {
    order.push('submit')
    return 'submitted'
  })
  const timed = { ...attempt, mode: 'practice', trial: false, settings: { practice: { timed: true, autoSubmit: false, checkEach: true } }, timeLimitMs: 60_000, activeMs: 61_000 }
  backend.getAttempt.mockResolvedValue({ ...payload, attempt: timed })
  mount()
  await ready()
  await run(() => view().onSubmitConfirmed())
  await waitFor(() => expect(order).toEqual(['time', 'submit']))
  expect(backend.saveActiveTime).toHaveBeenCalledWith('a', 61_000)
})

const exam = { ...attempt, mode: 'mock', skill: 'listening', trial: false, startedAt: new Date().toISOString() }
const listening = [
  { ref: 'g', skill: 'listening', audioStartMs: 0, media: { id: 'm', kind: 'audio' }, questions: [step('1')] },
  { ref: 'h', skill: 'listening', audioStartMs: 600_000, media: { id: 'm', kind: 'audio' }, questions: [step('2')] },
]
const examPayload = (minutes = 60) => ({ ...payload, attempt: { ...exam, deadlineAt: new Date(Date.now() + minutes * 60_000).toISOString() }, groups: listening })

it('asks before Back leaves a running attempt, then goes where Back was heading', async () => {
  guard.blocked = true
  mount()
  await ready()
  expect(guard.dirty()).toBe(true)
  expect(view().confirm).toBe('exit')
  act(() => view().onConfirmChange(null))
  expect(guard.stay).toHaveBeenCalledOnce()
  await run(() => view().onExitConfirmed())
  expect(guard.leave).toHaveBeenCalledOnce()
  expect(navigate).not.toHaveBeenCalled()
  expect(guard.dirty()).toBe(false)
})

it('lets the result open without asking', async () => {
  mount()
  await ready()
  navigate.mockImplementationOnce(() => expect(guard.dirty()).toBe(false))
  await run(() => view().onSubmitConfirmed())
  await waitFor(() => expect(navigate).toHaveBeenCalledOnce())
})

it('plays the exam recording from its start, straight through and at normal speed', async () => {
  backend.getAttempt.mockResolvedValue({ ...examPayload(), answers: [{ ref: '1', answer: 1, timeMs: 1, checked: false, isCorrect: null, revealed: null }] })
  mount()
  await ready()
  expect(view().index).toBe(1)
  expect(view().audio).toMatchObject({ playThrough: true, startSeconds: 0, rate: 1 })
  expect(view().menu.audio?.rate).toBeNull()
  act(() => view().audio!.onPositionChange!(42, false))
  await run(() => view().onGoTo(0))
  expect(view().audio?.resumeSeconds).toBe(42)
})

it('keeps the free player for practice', async () => {
  backend.getAttempt.mockResolvedValue({ ...payload, groups: listening })
  mount()
  await ready()
  await run(() => view().onGoTo(1))
  expect(view().audio).toMatchObject({ playThrough: false, allowScrub: true, startSeconds: 600 })
})

it('does not draw the attempt again for each second of the clock', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    backend.getAttempt.mockResolvedValue({ ...examPayload(), groups: [payload.groups[0]] })
    mount()
    await ready()
    await act(async () => { await vi.advanceTimersByTimeAsync(1_500) })
    const drawn = vi.mocked(ExamAttemptView).mock.calls.length
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(vi.mocked(ExamAttemptView).mock.calls.length).toBe(drawn)
  } finally {
    vi.useRealTimers()
  }
})

it('locks the answers when the time runs out', async () => {
  backend.getAttempt.mockResolvedValue({ ...examPayload(), attempt: { ...exam, deadlineAt: new Date(Date.now() - 60_000).toISOString() }, groups: [payload.groups[0]] })
  backend.submitAttempt.mockReturnValue(new Promise(() => undefined))
  mount()
  await ready()
  await waitFor(() => expect(view().locked).toBe(true))
  await waitFor(() => expect(backend.submitAttempt).toHaveBeenCalledWith('a'))
})

it('locks the attempt while another device takes an exam, and leaves without touching its answers', async () => {
  device.taken = true
  mount()
  await ready()
  expect(view().device).toMatchObject({ open: true, checking: false })
  expect(view().locked).toBe(true)
  expect(view().audio).toBeNull()
  expect(keys().enabled).toBe(false)
  expect(guard.dirty()).toBe(false)
  act(() => view().device!.onRetry())
  expect(device.retry).toHaveBeenCalledOnce()
  await run(() => view().device!.onLeave())
  expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ params: { examId: 'e' } }), true)
  expect(backend.saveAnswerTime).not.toHaveBeenCalled()
})

it('does not submit a paper another device is working on when the time runs out', async () => {
  device.taken = true
  backend.getAttempt.mockResolvedValue({ ...examPayload(), attempt: { ...exam, deadlineAt: new Date(Date.now() - 60_000).toISOString() } })
  mount()
  await ready()
  await run(() => undefined)
  expect(backend.submitAttempt).not.toHaveBeenCalled()
})

it('claims the device only for a running attempt that is not a trial, and reads the attempt again once it is free', async () => {
  mount()
  await ready()
  expect(device.asked).toBeNull()
  backend.getAttempt.mockResolvedValue(examPayload())
  mount()
  await waitFor(() => expect(device.asked).toBe('a'))
  const reads = backend.getAttempt.mock.calls.length
  act(() => device.regained())
  await waitFor(() => expect(backend.getAttempt.mock.calls.length).toBe(reads + 1))
})
