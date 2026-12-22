import { act, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'
import type { ComponentProps, ReactElement } from 'react'
import { ExamDetailScreen } from './exam-detail-screen'
import { ExamReviewScreen } from './exam-review-screen'
import { ExamResultScreen } from './exam-result-screen'
import { ExamTrialsScreen } from './exam-trials-screen'
import { type ExamAttemptsTabProps, type ExamWordsTab } from '../ui/exam-attempts-tab'
import { ExamDetailView } from '../ui/exam-detail-view'
import { ExamReviewView } from '../ui/exam-review-view'
import { ExamResultView } from '../ui/exam-result-view'
import { ExamTrialsView } from '../ui/exam-trials-view'

const savedPreference = vi.fn()
vi.mock('../ui/exam-detail-view', () => ({ ExamDetailView: vi.fn(() => null) }))
vi.mock('../ui/exam-review-view', () => ({ ExamReviewView: vi.fn(() => null) }))
vi.mock('../ui/exam-result-view', () => ({ ExamResultView: vi.fn(() => null) }))
vi.mock('../ui/exam-trials-view', () => ({ ExamTrialsView: vi.fn(() => null) }))
vi.mock('@/features/curated', () => ({ getPreview: (...args: unknown[]) => preview(...args), cloneDeck: (...args: unknown[]) => clone(...args) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-frame-title', () => ({ useFrameTitle: vi.fn() }))
vi.mock('../hooks/use-exam-backend', () => ({ useExamBackend: () => backend, KEPT_CONTENT_TTL_SECONDS: 60, PASSING_CONTENT_TTL_SECONDS: 1 }))
vi.mock('@/infrastructure/powersync/sync-streams', () => ({ useSyncStreams: () => streams }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => null }))
vi.mock('@/shared/hooks/use-live-read', () => ({ useLiveRead: () => size }))
vi.mock('../hooks/use-my-assignment', () => ({ useMyAssignment: () => assignment }))
vi.mock('../hooks/use-exam-preferences', () => ({ useExamPreferences: () => ({ preferences: { audioRate: 1, startMode: null, practiceTimed: null, practiceAutoSubmit: null, practiceCheckEach: null, autoAdvance: false }, save: savedPreference }) }))
vi.mock('../hooks/use-media-urls', () => ({ useMediaRead: () => ({ urls: { m: 'clip' }, status: 'ready' }) }))
vi.mock('../hooks/use-vocab-bridge', () => ({
  useVocabBridge: () => ({
    status: 'ready',
    words: [],
    pair: null,
    decks: [],
    saving: false,
    lookup: (word: string) => ({ term: word, meaning: '', found: false }),
    saveToSrs: vi.fn(),
  }),
}))
vi.mock('@/features/exam-authoring', () => ({ useExam: () => author }))
vi.mock('@/infrastructure/supabase/use-server-read', () => ({ useServerRead: () => trials }))
vi.mock('../data/exam-trials', () => ({ startTrial: (...args: unknown[]) => trial(...args) }))

const detail = () => vi.mocked(ExamDetailView).mock.calls.at(-1)![0]
const review = () => vi.mocked(ExamReviewView).mock.calls.at(-1)![0]
const result = () => vi.mocked(ExamResultView).mock.calls.at(-1)![0]
const trialView = () => vi.mocked(ExamTrialsView).mock.calls.at(-1)![0]

const words = () => (detail().wordsTab as ReactElement<ComponentProps<typeof ExamWordsTab>>).props
const history = () => (detail().historyTab as ReactElement<ExamAttemptsTabProps>).props
const preview = vi.fn()
const clone = vi.fn()
const trial = vi.fn()
const started = vi.fn()
let client: object | null = {}
const streams = { fetch: vi.fn(), evict: vi.fn() }
const size = { status: 'ready', data: { bytes: null as null | number, versionId: 'v' } }
const sections = ['reading', 'listening'].map(skill => ({ skill, questionCount: 2, durationSeconds: 60, actualCount: 2 }))
const version = { id: 'v', features: { vocabularyDeckId: 'deck' }, sections, questionCount: 4 }
const overview = { title: 'Paper', formatId: 'f', kind: 'mock', version, open: [{ id: 'a' }], scopes: [], stats: {} }
const given = { id: 'g', mode: 'mock', versionId: 'v', className: 'Class', dueAt: null, opensAt: null, attemptsLeft: null }
let assignment: unknown = { status: 'none' }
const backend = {
  getOverview: vi.fn().mockResolvedValue(overview), listFormats: async () => [{ id: 'f', name: 'Format' }],
  listMyMarks: async () => [], listMyAttempts: vi.fn().mockResolvedValue([{}]), discardAttempt: vi.fn(),
  getResult: vi.fn(), setMark: vi.fn(), startAttempt: vi.fn(),
}
const screen = () => <ExamDetailScreen examId="e" tab="overview" onTabChange={vi.fn()} assignmentId="g" onStarted={started} />

it('retries failed reads and reloads history after discarding a local attempt', async () => {
  backend.listMyAttempts.mockClear()
  backend.getOverview.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(null)
  preview.mockResolvedValue({ cardCount: 3, cards: [{ firstText: 'a', secondText: 'b' }] })
  renderWithIntl(screen())
  await waitFor(() => expect(detail().status).toBe('error'))
  act(() => detail().onRetry())
  await waitFor(() => expect(detail().status).toBe('notFound'))
  await expect(words().onCopy()).rejects.toThrow('no vocabulary')
  act(() => detail().onRetry())
  await waitFor(() => expect(words().words.status).toBe('ready'))
  expect(words().words).toMatchObject({ total: 3, words: [{ term: 'a', meaning: 'b' }] })
  expect(detail()).toMatchObject({ historyCount: 1, formatName: 'Format', running: { id: 'a' } })
  await words().onCopy()
  expect(clone).toHaveBeenCalledWith(client, 'deck')
  await act(async () => history().onDiscard('a'))
  expect(backend.listMyAttempts).toHaveBeenCalledTimes(2)
})

it('restricts assignment choices and retries a failed download before starting', async () => {
  preview.mockRejectedValueOnce(new Error())
  assignment = { status: 'missing' }
  const { rerender } = renderWithIntl(screen())
  await waitFor(() => expect(detail().status).toBe('ready'))
  expect(detail().assignment.status).toBe('missing')
  for (const patch of [{ versionId: 'old' }, { attemptsLeft: 0 }, { opensAt: '2099-01-01' }, { dueAt: '2026-01-01', attemptsLeft: 1 }]) {
    assignment = { status: 'ready', assignment: { ...given, ...patch } }
    rerender(screen())
    expect(detail().assignment.status).toBe('ready')
    expect(detail().choices).toHaveLength('versionId' in patch || patch.attemptsLeft === 0 ? 5 : 1)
  }
  expect(detail().running).toBeNull()
  streams.fetch.mockRejectedValueOnce(new Error())
  act(() => detail().onDownloadRequest())
  expect(detail().downloadDialog.open).toBe(true)
  await act(async () => { detail().downloadDialog.onFetch(false) })
  expect(detail().download.status).toBe('failed')
  const choice = detail().choices[0]!
  act(() => detail().onStartRequest(choice))
  await act(async () => { detail().downloadDialog.onFetch(true) })
  expect(detail().startDialog.open).toBe(true)
  backend.startAttempt.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ attempt: { id: 'new' }, resumed: false })
  expect(detail().startDialog.initial).toMatchObject({ mode: 'mock', skill: null, timed: false })
  const draft = detail().startDialog.initial
  await act(async () => { detail().startDialog.onStart(draft, choice) })
  expect(detail().startDialog.error).toBeTruthy()
  await act(async () => { detail().startDialog.onStart(draft, choice) })
  expect(started).toHaveBeenCalledWith('new')
  expect(backend.startAttempt).toHaveBeenCalledWith('v', 'mock', null, { id: 'g', mode: 'mock', opensAt: null }, { practice: null })
  expect(savedPreference).toHaveBeenCalledWith('exam.start.mode', 'mock')
  size.data.bytes = 123
  rerender(screen())
  expect(detail().download.status).toBe('onDevice')
  await detail().onRemoveDownload()
  expect(streams.evict).toHaveBeenCalled()
  size.data.bytes = null
  assignment = { status: 'none' }
})

it('asks before a start reopens a running attempt, then continues it or starts again with the new settings', async () => {
  size.data.bytes = 123
  backend.startAttempt.mockReset().mockResolvedValue({ attempt: { id: 'old', assignmentId: null }, resumed: true })
  backend.discardAttempt.mockReset().mockResolvedValue(undefined)
  started.mockClear()
  renderWithIntl(screen())
  await waitFor(() => expect(detail().status).toBe('ready'))
  const choice = detail().choices[0]!
  act(() => detail().onStartRequest(choice))
  const draft = { ...detail().startDialog.initial, autoAdvance: true }
  const press = () => act(async () => { detail().startDialog.onStart(draft, choice) })
  await press()
  expect(started).not.toHaveBeenCalled()
  expect(detail().runningDialog).toMatchObject({ open: true, canRestart: true })
  act(() => detail().runningDialog.onCancel())
  expect(detail().runningDialog.open).toBe(false)
  expect(detail().startDialog.open).toBe(true)
  await press()
  act(() => detail().runningDialog.onResume())
  expect(started).toHaveBeenLastCalledWith('old')
  expect(backend.discardAttempt).not.toHaveBeenCalled()
  act(() => detail().onStartRequest(choice))
  await press()
  backend.discardAttempt.mockRejectedValueOnce(new Error())
  await act(async () => { detail().runningDialog.onRestart() })
  expect(detail().runningDialog).toMatchObject({ open: true, error: expect.any(String) })
  backend.startAttempt.mockResolvedValueOnce({ attempt: { id: 'new', assignmentId: null }, resumed: false })
  await act(async () => { detail().runningDialog.onRestart() })
  expect(backend.discardAttempt).toHaveBeenLastCalledWith('old')
  expect(started).toHaveBeenLastCalledWith('new')
  size.data.bytes = null
})

it('only continues a running attempt of an assignment', async () => {
  size.data.bytes = 123
  assignment = { status: 'ready', assignment: given }
  backend.startAttempt.mockReset().mockResolvedValue({ attempt: { id: 'old' }, resumed: true })
  renderWithIntl(screen())
  await waitFor(() => expect(detail().choices).toHaveLength(1))
  const choice = detail().choices[0]!
  act(() => detail().onStartRequest(choice))
  await act(async () => { detail().startDialog.onStart(detail().startDialog.initial, choice) })
  expect(detail().runningDialog).toMatchObject({ open: true, canRestart: false })
  assignment = { status: 'none' }
  size.data.bytes = null
})

const questions = [1, 2, 3, 4].map(number => ({ number, ref: String(number), media: null, answered: number !== 4, correct: number === 1 }))
const report = {
  exam: { title: 'Test' }, attempt: { examId: 'e', versionId: 'v', trial: false, mode: 'mock', skill: null },
  marks: [{ ref: '2', bookmarked: true, note: 'why' }], transcripts: { b: 'listen' }, questions,
  groups: [
    { ref: 'a', media: null, questions: questions.slice(0, 1) },
    { ref: 'b', media: { id: 'm', kind: 'audio' }, showTogether: true, questions: questions.slice(1, 3) },
    { ref: 'c', media: null, questions: questions.slice(3) },
  ],
}

it('moves past a whole group and rolls back a failed mark edit', async () => {
  backend.getResult.mockResolvedValue(report)
  const place = vi.fn()
  const show = (q: number, filter: 'all' | 'bookmarked') => <ExamReviewScreen attemptId="a" q={q} filter={filter} onPlace={place} />
  const { rerender } = renderWithIntl(show(2, 'all'))
  review().onToggleBookmark()
  await review().onSaveNote('')
  await waitFor(() => expect(review().status).toBe('ready'))
  expect(review().questions).toHaveLength(2)
  expect(review().audio?.src).toBe('clip')
  expect(review().question).toMatchObject({ transcript: 'listen', bookmarked: true, note: 'why' })
  review().onMove(-1)
  review().onMove(1)
  review().onJump(2)
  review().onFilterChange('bookmarked')
  expect(place.mock.calls.map(([p]) => p.q)).toEqual([1, 4, 3, 2])
  rerender(show(2, 'bookmarked'))
  expect(review().kept).toBe(1)
  expect(review().questions).toBeUndefined()
  backend.setMark.mockRejectedValueOnce(new Error())
  await act(async () => { review().onToggleBookmark('2') })
  expect(review().markError).toBeTruthy()
  expect(review().question?.bookmarked).toBe(true)
  await act(async () => review().onSaveNote(' memo ', '3'))
  expect(backend.setMark).toHaveBeenLastCalledWith('v', '3', false, 'memo')
  await act(async () => { review().onToggleBookmark() })
  expect(review().question).toBeNull()
  rerender(show(1, 'all'))
  expect(review().audio).toBeNull()
})

it.each([true, false])('keeps trial results separate from learner history (trial %s)', async trialMode => {
  backend.getOverview.mockClear()
  backend.getResult.mockResolvedValue({ ...report, attempt: { ...report.attempt, trial: trialMode, skill: 'reading' } })
  renderWithIntl(<ExamResultScreen attemptId="a" />)
  await waitFor(() => expect(result().status).toBe('ready'))
  expect(backend.getOverview).toHaveBeenCalledTimes(trialMode ? 0 : 1)
  expect(Boolean(result().trialScope)).toBe(trialMode)
  expect(result().review({ q: 2 })).toMatchObject({ search: { q: 2 } })
})

const author = { state: { status: 'loading', exam: { title: 'Draft', kind: 'practice', check: { sections } } }, reload: vi.fn() }
const trials = { state: { status: 'error', value: [{ status: 'in_progress', totalScore: null }, { status: 'submitted', totalScore: 1, maxScore: 3 }] }, reload: vi.fn() }

it('starts trials only for available sections and keeps errors inside the open dialog', async () => {
  const show = () => <ExamTrialsScreen examId="e" back={{ to: '/exams' }} onStarted={started} />
  const { rerender } = renderWithIntl(show())
  expect(trialView().listFailed).toBe(true)
  trialView().onRetry()
  expect(trials.reload).toHaveBeenCalled()
  author.state = { ...author.state, status: 'ready' }
  trials.state = { ...trials.state, status: 'ready' }
  rerender(show())
  expect(trialView().startDialog.choices).toHaveLength(2)
  expect(trialView().trials).toMatchObject([{ running: true }, { running: false, score: { value: 1, max: 3 } }])
  author.state.exam = { ...author.state.exam, kind: 'mock' }
  rerender(show())
  expect(trialView().startDialog.choices).toMatchObject([{ questions: 4 }])
  act(() => trialView().onStartRequest())
  const start = () => trialView().startDialog.onStart(trialView().startDialog.choices[0]!)
  client = null
  act(start)
  expect(trial).not.toHaveBeenCalled()
  client = {}
  trial.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ attempt: { id: 'trial' } })
  await act(async () => { start() })
  expect(trialView().startDialog.error).toBeTruthy()
  await act(async () => { start() })
  expect(started).toHaveBeenCalledWith('trial')
  expect(trialView().startDialog.open).toBe(false)
})

it('writes the assignment dates in the language of the app, not of the device', async () => {
  const dueAt = '2026-03-04T10:00:00.000Z'
  const opensAt = '2099-05-06T08:30:00.000Z'
  assignment = { status: 'ready', assignment: { ...given, dueAt, attemptsLeft: 2 } }
  const { rerender } = renderWithIntl(screen())
  await waitFor(() => expect(detail().status).toBe('ready'))
  const day = new Intl.DateTimeFormat('vi', { dateStyle: 'medium' }).format(new Date(dueAt))
  expect(detail().assignment).toMatchObject({ status: 'ready' })
  expect((detail().assignment as { detail: string }).detail).toContain(day)
  assignment = { status: 'ready', assignment: { ...given, opensAt } }
  rerender(screen())
  const opening = new Intl.DateTimeFormat('vi', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(opensAt))
  expect((detail().assignment as { detail: string }).detail).toContain(opening)
  assignment = { status: 'none' }
})
