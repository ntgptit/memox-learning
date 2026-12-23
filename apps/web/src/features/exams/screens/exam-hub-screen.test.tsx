import { act, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

import { clearRemoteReadCache } from '@/shared/hooks/remote-read-cache'

import { renderWithIntl } from '../../../../tests/render'
import type { AttemptRow } from '../data/exam-catalogue'
import { ExamHistoryView } from '../ui/exam-history-view'
import { ExamHubView } from '../ui/exam-hub-view'
import { ExamHistoryScreen } from './exam-history-screen'
import { ExamHubScreen } from './exam-hub-screen'

vi.mock('../ui/exam-hub-view', () => ({ ExamHubView: vi.fn(() => null) }))
vi.mock('../ui/exam-history-view', () => ({ ExamHistoryView: vi.fn(() => null) }))
vi.mock('../hooks/use-exam-backend', () => ({ useExamBackend: () => backend }))
vi.mock('../hooks/use-mistake-vault', () => ({ useMistakeVault: () => ({ status: 'loading' }) }))
vi.mock('../hooks/use-exam-targets', () => ({ useExamTargets: () => ({ status: 'ready', targets: [], save: vi.fn(), remove: vi.fn() }) }))
vi.mock('@/infrastructure/supabase/use-server-read', () => ({ useServerRead: () => ({ state: { status: 'loading' } }) }))

const format = (id: string) => ({ id, code: id, name: id, skills: [], levelMin: 1, levelMax: 2, examCount: 1 })
const exam = (examId: string) => ({ examId, title: '제102회', kind: 'test', sections: [], myAttempts: 0, myOpenAttempts: 0 })
const attempt = (attemptId: string): AttemptRow => ({
  attemptId,
  examId: 'exam of topik-1',
  examTitle: '제102회',
  versionId: 'v1',
  version: 1,
  isCurrentVersion: true,
  mode: 'mock',
  skill: null,
  status: 'in_progress',
  startedAt: '2026-12-23T01:00:00Z',
  deadlineAt: null,
  submittedAt: null,
  totalScore: null,
  maxScore: null,
  correctCount: null,
  answeredCount: 23,
  questionCount: 70,
  level: null,
  durationMs: null,
})
let changed: () => void = () => undefined
const backend = {
  listFormats: vi.fn(async () => [format('topik-1'), format('topik-2')]),
  listMyAttempts: vi.fn<() => Promise<AttemptRow[]>>(async () => []),
  readHomeSummary: async () => ({ running: null, openExamCount: 2, closedAttemptCount: 0 }),
  listPublished: async (formatId: string) => [exam(`exam of ${formatId}`)],
  getProgress: vi.fn(async () => []),
  readRecentFormat: vi.fn<() => Promise<string | null>>(),
  watch: (onChange: () => void) => {
    changed = onChange
    return () => undefined
  },
}
const hub = () => vi.mocked(ExamHubView).mock.calls.at(-1)![0]
const formatIds = () => hub().formats.map((each) => each.id)

beforeEach(() => {
  clearRemoteReadCache()
  vi.clearAllMocks()
  backend.listMyAttempts.mockResolvedValue([])
})

it('lists the format used last first: the cards, the newest exams of one edition and the goal card (TPK-CLI-65)', async () => {
  backend.readRecentFormat.mockResolvedValue('topik-2')
  renderWithIntl(<ExamHubScreen />)
  await waitFor(() => expect(hub().status).toBe('ready'))
  expect(formatIds()).toEqual(['topik-2', 'topik-1'])
  expect(hub().tests.items.map((item) => item.examId)).toEqual(['exam of topik-2', 'exam of topik-1'])
  expect(hub().readinessFormat?.id).toBe('topik-2')
})

it('keeps the order while the learner is on the page and takes the new one at the next visit', async () => {
  backend.readRecentFormat.mockResolvedValue('topik-1')
  const { unmount } = renderWithIntl(<ExamHubScreen />)
  await waitFor(() => expect(hub().status).toBe('ready'))
  backend.readRecentFormat.mockResolvedValue('topik-2')
  const reads = backend.listFormats.mock.calls.length
  await act(async () => changed())
  await waitFor(() => expect(backend.listFormats.mock.calls.length).toBeGreaterThan(reads))
  expect(formatIds()).toEqual(['topik-1', 'topik-2'])
  unmount()
  renderWithIntl(<ExamHubScreen />)
  await waitFor(() => expect(formatIds()).toEqual(['topik-2', 'topik-1']))
})

it('offers the newest exam of the format used last, then the attempt that syncs in while the page is open, with the cards in the same order (TPK-CLI-65, -66)', async () => {
  backend.readRecentFormat.mockResolvedValue('topik-2')
  renderWithIntl(<ExamHubScreen />)
  await waitFor(() => expect(hub().status).toBe('ready'))
  expect(hub().stage).toMatchObject({ kind: 'newest', exam: { examId: 'exam of topik-2' } })
  backend.readRecentFormat.mockResolvedValue('topik-1')
  backend.listMyAttempts.mockResolvedValue([attempt('a2'), attempt('a1')])
  await act(async () => changed())
  await waitFor(() => expect(hub().stage).toMatchObject({ kind: 'resume', attempt: { attemptId: 'a2', answered: 23, total: 70 }, others: 1 }))
  expect(formatIds()).toEqual(['topik-2', 'topik-1'])
})

it('offers nothing while it loads', () => {
  renderWithIntl(<ExamHubScreen />)
  expect(hub().status).toBe('loading')
  expect(hub().stage).toBeNull()
})

it('opens the history on the format used last until the learner picks one', async () => {
  backend.readRecentFormat.mockResolvedValue('topik-2')
  const view = () => vi.mocked(ExamHistoryView).mock.calls.at(-1)![0]
  const { rerender } = renderWithIntl(<ExamHistoryScreen formatId={null} onFormatChange={vi.fn()} />)
  await waitFor(() => expect(view().formatId).toBe('topik-2'))
  rerender(<ExamHistoryScreen formatId="topik-1" onFormatChange={vi.fn()} />)
  await waitFor(() => expect(view().formatId).toBe('topik-1'))
})
