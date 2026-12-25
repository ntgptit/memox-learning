import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamOverview } from '../data/exam-overview'

import { ExamAttemptsTab, ExamWordsTab } from './exam-attempts-tab'
import { ExamDetailView, type ExamDetailViewProps } from './exam-detail-view'
import { ExamOverviewTab } from './exam-overview-tab'
import { ExamDownloadDialog, ExamStartDialog } from './exam-start-dialogs'

const overview: ExamOverview = {
  examId: 'e1',
  title: 'TOPIK II kỳ 96',
  code: '96',
  kind: 'test',
  formatId: 'f1',
  version: {
    id: 'v1',
    number: 1,
    open: true,
    sections: [
      { skill: 'listening', questionCount: 50, durationSeconds: 3600, maxScore: 100 },
      { skill: 'reading', questionCount: 50, durationSeconds: 4200, maxScore: 100 },
    ],
    features: { explanations: true, transcripts: true, vocabularyDeckId: 'd1' },
    questionCount: 100,
    audioMode: null,
  },
  stats: { attempts: 0, closed: 0, correct: 0, answered: 0, questions: 0, durationMs: 0, lastActivityAt: null },
  open: [],
  scopes: [],
  recent: [],
  review: { hardest: { number: 47, count: 2, attemptId: 'a1' }, mostSkipped: null },
  marks: { bookmarks: 0, notes: 0 },
}

const choices = [
  { mode: 'mock' as const, skill: null, questions: 100, seconds: 7800, points: 200 },
  { mode: 'mock' as const, skill: 'listening' as const, questions: 50, seconds: 3600, points: 100 },
]

function props(overrides: Partial<ExamDetailViewProps> = {}): ExamDetailViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    overview,
    formatName: 'TOPIK II',
    choices,
    running: null,
    onStartRequest: vi.fn(),
    download: { status: 'missing', online: true },
    onDownloadRequest: vi.fn(),
    onRemoveDownload: vi.fn().mockResolvedValue(undefined),
    assignment: { status: 'none' },
    tab: 'overview',
    onTabChange: vi.fn(),
    historyCount: 3,
    overviewTab: <p>overview</p>,
    historyTab: <p>history</p>,
    wordsTab: <p>words</p>,
    startDialog: {
      open: false,
      onOpenChange: vi.fn(),
      title: 'TOPIK II kỳ 96',
      options: choices,
      initial: { mode: null, skill: null, timed: false, autoSubmit: false, checkEach: false, autoAdvance: false },
      onStart: vi.fn(),
      pending: false,
      error: null,
    },
    runningDialog: { open: false, canRestart: true, pending: false, error: null, onCancel: vi.fn(), onResume: vi.fn(), onRestart: vi.fn() },
    downloadDialog: { open: false, onOpenChange: vi.fn(), onFetch: vi.fn(), online: true },
    ...overrides,
  }
}

describe('ExamDetailView (S25, SCR-C-EXAM-DETAIL)', () => {
  it('starts the whole paper or one part of a test (ACT-C-EXAM-DETAIL-START) and offers the download (ACT-C-EXAM-DETAIL-DOWNLOAD)', async () => {
    const onStartRequest = vi.fn()
    const onDownloadRequest = vi.fn()
    const { container } = await renderWithRouter(<ExamDetailView {...props({ onStartRequest, onDownloadRequest })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Làm bài thi cả đề' }))
    expect(onStartRequest).toHaveBeenLastCalledWith(choices[0])
    await userEvent.click(screen.getByRole('button', { name: 'Làm một phần' }))
    expect(onStartRequest).toHaveBeenLastCalledWith(null)
    await userEvent.click(screen.getByRole('button', { name: 'Tải về máy' }))
    expect(onDownloadRequest).toHaveBeenCalled()
    assertScreenContracts(container)
  })

  it('resumes a running attempt as the one filled button with a running progress strip (ST-C-EXAM-DETAIL-IN-PROGRESS, ACT-C-EXAM-DETAIL-RESUME)', async () => {
    const { container } = await renderWithRouter(<ExamDetailView {...props({ running: { attemptId: 'a9', mode: 'mock', skill: null, startedAt: '', deadlineAt: null, answered: 12 } })} />)
    expect(await screen.findByRole('link', { name: 'Làm tiếp' })).toHaveAttribute('href', '/exams/attempts/a9')
    expect(screen.queryByRole('button', { name: 'Làm bài thi cả đề' })).not.toBeInTheDocument()
    expect(screen.getByText('Đang làm dở')).toHaveAttribute('data-slot', 'badge')
    expect(screen.getByRole('progressbar', { name: 'Đã trả lời 12/100 câu' })).toHaveAttribute('aria-valuenow', '12')
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam', 'rounded-4xl')
    expect(container.querySelector('[data-slot="section-surface"][data-surface="tray"]')).toBeNull()
    expect(container.firstElementChild).toHaveClass('bg-background')
    assertScreenContracts(container)
  })

  it('waits while the content is fetched (ST-C-EXAM-DETAIL-FETCHING)', async () => {
    await renderWithRouter(<ExamDetailView {...props({ download: { status: 'fetching', keep: true, waiting: false } })} />)
    expect(await screen.findByRole('button', { name: 'Làm bài thi cả đề' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải đề về máy…')
  })

  it('removes the download after a confirmation (ST-C-EXAM-DETAIL-ON-DEVICE, ACT-C-EXAM-DETAIL-REMOVE)', async () => {
    const onRemoveDownload = vi.fn().mockResolvedValue(undefined)
    await renderWithRouter(<ExamDetailView {...props({ download: { status: 'onDevice', bytes: 25_000, kept: true }, onRemoveDownload })} />)
    expect(await screen.findByText(/Đã tải về máy · 24 KB/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn bản tải về máy' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá bản tải về máy' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá bản tải của đề này?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá bản tải' }))
    expect(onRemoveDownload).toHaveBeenCalled()
  })

  it('says content fetched to work online is only on the device for now and offers to keep it (ST-C-EXAM-DETAIL-ON-DEVICE-FOR-NOW)', async () => {
    const onDownloadRequest = vi.fn()
    await renderWithRouter(<ExamDetailView {...props({ download: { status: 'onDevice', bytes: 25_000, kept: false }, onDownloadRequest })} />)
    expect(await screen.findByText(/Tạm có trên máy · 24 KB/)).toBeInTheDocument()
    expect(screen.queryByText(/Đã tải về máy/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tải về máy' }))
    expect(onDownloadRequest).toHaveBeenCalled()
  })

  it('disables removing the download while an attempt is in progress', async () => {
    const withOpen = {
      ...overview,
      open: [{ attemptId: 'open-1', mode: 'mock' as const, skill: null, answered: 5, total: 50, startedAt: '2026-12-08T09:00:00Z', deadlineAt: null }],
    }
    await renderWithRouter(<ExamDetailView {...props({ overview: withOpen, download: { status: 'onDevice', bytes: 25_000, kept: true } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tuỳ chọn bản tải về máy' }))
    const removeItem = await screen.findByRole('menuitem', { name: 'Xoá bản tải về máy' })
    expect(removeItem).toHaveAttribute('aria-disabled', 'true')
  })

  it('switches tab (ACT-C-EXAM-DETAIL-TAB) and names the history count', async () => {
    const onTabChange = vi.fn()
    await renderWithRouter(<ExamDetailView {...props({ onTabChange })} />)
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử, 3' }))
    expect(onTabChange).toHaveBeenCalledWith('history')
    expect(screen.getByRole('tab', { name: 'Từ vựng' })).toBeInTheDocument()
  })

  it('shows the assignment, the not-found and the error states (ST-C-EXAM-DETAIL-ASSIGNMENT, -ASSIGNMENT-MISSING, -NOT-FOUND, -ERROR)', async () => {
    const first = await renderWithRouter(<ExamDetailView {...props({ assignment: { status: 'ready', label: 'Bài giao · Lớp 2A', detail: 'hạn 12/12, còn 2 lượt', blocked: null } })} />)
    expect(await screen.findByText('Bài giao · Lớp 2A')).toBeInTheDocument()
    first.unmount()
    const second = await renderWithRouter(<ExamDetailView {...props({ assignment: { status: 'missing' } })} />)
    expect(await screen.findByText(/Không tìm thấy bài giao này/)).toBeInTheDocument()
    second.unmount()
    const third = await renderWithRouter(<ExamDetailView {...props({ status: 'notFound', overview: null })} />)
    expect(await screen.findByText('Không tìm thấy đề này')).toBeInTheDocument()
    assertScreenContracts(third.container)
    third.unmount()
    const fourth = await renderWithRouter(<ExamDetailView {...props({ status: 'error', overview: null })} />)
    expect(await screen.findByText('Không tải được đề thi')).toBeInTheDocument()
    assertScreenContracts(fourth.container)
  })
})

describe('the tabs of the exam page', () => {
  it('overview: figures, the question to review and the empty marks without nested raised surfaces (ST-C-EXAM-TAB-OVERVIEW-LOADED, -NO-MARKS, ACT-C-EXAM-TAB-OVERVIEW-REVIEW)', async () => {
    const figures = { attempts: 3, closed: 2, accuracy: 64, answerRate: 92, best: 187, average: 176, latest: 181, maxScore: 200, durationMs: 18_760_000, lastActivityAt: null }
    const { container } = await renderWithRouter(
      <ExamDetailView
        {...props({
          overviewTab: <ExamOverviewTab figures={figures} scope="full" onScopeChange={vi.fn()} scopes={['full', 'reading']} review={overview.review} marks={[]} />,
        })}
      />,
    )
    expect(await screen.findByText('64%')).toBeInTheDocument()
    expect(screen.getByText('187/200')).toBeInTheDocument()
    expect(screen.getByText('5:12:40')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Câu 47.*Sai 2 lần/s })).toHaveAttribute('href', '/exams/attempts/a1/review?q=47')
    expect(screen.getByText(/Chưa có câu nào được đánh dấu/)).toBeInTheDocument()
    expect(container.querySelector('[data-filter-bar]')).not.toBeNull()
    expect(container.querySelector('[data-part="g4"] > div')).not.toHaveClass('bg-surface-raised')
    expect(container.querySelector('[data-slot="overview-marks-card"]')).toBeNull()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    const list = container.querySelector('dl[data-part="g4"]')
    const groups = Array.from(list?.children ?? [])
    expect(groups.map((group) => group.tagName)).toEqual(Array(8).fill('DIV'))
    for (const group of groups) {
      expect(Array.from(group.children).map((child) => child.tagName)).toEqual(['DT', 'DD'])
    }
    assertScreenContracts(container)
  })

  it('history: a closed attempt opens its result, a running one is discarded after a confirmation (ACT-C-EXAM-TAB-HISTORY-OPEN, -DISCARD)', async () => {
    const onDiscard = vi.fn().mockResolvedValue(undefined)
    const base = { examId: 'e1', examTitle: 'x', versionId: 'v1', version: 1, isCurrentVersion: true, skill: null, deadlineAt: null, maxScore: 200, level: null, durationMs: 60_000, questionCount: 100 }
    const attempts = [
      { ...base, attemptId: 'r1', mode: 'mock' as const, status: 'in_progress' as const, startedAt: '2026-12-08T09:00:00Z', submittedAt: null, totalScore: null, correctCount: null, answeredCount: 12 },
      { ...base, attemptId: 'c1', mode: 'mock' as const, status: 'submitted' as const, startedAt: '2026-12-01T09:00:00Z', submittedAt: '2026-12-01T10:00:00Z', totalScore: 181, correctCount: 80, answeredCount: 90 },
    ]
    const { container, unmount } = await renderWithRouter(
      <ExamDetailView
        {...props({
          tab: 'history',
          historyTab: <ExamAttemptsTab status="ready" online onRetry={vi.fn()} attempts={attempts} onDiscard={onDiscard} />,
        })}
      />,
    )
    expect(await screen.findByRole('link', { name: /181 \/ 200/ })).toHaveAttribute('href', '/exams/attempts/c1/result')
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(container)
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ lượt đang làm: Làm bài thi cả đề' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Bỏ lượt này' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Bỏ lượt này' }))
    expect(onDiscard).toHaveBeenCalledWith('r1')
    unmount()
    const emptyHistory = await renderWithRouter(<ExamAttemptsTab status="ready" online onRetry={vi.fn()} attempts={[]} onDiscard={onDiscard} />)
    expect(await screen.findByText('Bạn chưa làm đề này')).toBeInTheDocument()
    assertScreenContracts(emptyHistory.container)
  })

  it('words: filters vocabulary, copies after confirmation, or explains why it cannot be shown (ST-C-EXAM-TAB-WORDS-LOADED, -OPEN, -UNAVAILABLE)', async () => {
    const onCopy = vi.fn().mockResolvedValue(undefined)
    const vocab = [
      { term: '날씨', meaning: 'thời tiết' },
      { term: '약속', meaning: 'cuộc hẹn' },
      { term: '교통', meaning: 'giao thông' },
      { term: '환경', meaning: 'môi trường' },
      { term: '문화', meaning: 'văn hoá' },
    ]
    const first = await renderWithRouter(
      <ExamDetailView
        {...props({
          tab: 'words',
          wordsTab: <ExamWordsTab words={{ status: 'ready', total: 86, words: vocab }} lang="ko" onCopy={onCopy} />,
        })}
      />,
    )
    expect(await screen.findByText('날씨')).toBeInTheDocument()
    expect(screen.getByText('Hiện 5 trong 86 từ; bản sao có đủ.')).toBeInTheDocument()
    expect(first.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(first.container)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm kiếm' }), '날씨')
    expect(screen.getByText('날씨')).toBeInTheDocument()
    expect(screen.queryByText('문화')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Thêm từ vựng của đề vào bộ thẻ?' })).getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }))
    expect(onCopy).toHaveBeenCalled()
    first.unmount()
    const unavailable = await renderWithRouter(<ExamWordsTab words={{ status: 'unavailable' }} lang="ko" onCopy={onCopy} />)
    expect(await screen.findByText('Chưa xem được từ vựng')).toBeInTheDocument()
    assertScreenContracts(unavailable.container)
  })
})

describe('the start dialogs (SCR-C-EXAM-START, SCR-C-EXAM-DOWNLOAD)', () => {
  it('chooses a part, warns about the mock clock and starts (ACT-C-EXAM-START-SECTION, -CONFIRM, ST-C-EXAM-START-OPEN)', async () => {
    const onStart = vi.fn()
    await renderWithRouter(<ExamStartDialog open onOpenChange={vi.fn()} choices={choices} initial={null} onStart={onStart} pending={false} error={null} />)
    expect(await screen.findByText(/Đồng hồ chạy liên tục/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /Làm bài thi phần Nghe/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    expect(onStart).toHaveBeenCalledWith(choices[1])
  })

  it('waits while the attempt is created (ST-C-EXAM-START-SUBMITTING)', async () => {
    await renderWithRouter(<ExamStartDialog open onOpenChange={vi.fn()} choices={choices} initial={choices[0] ?? null} onStart={vi.fn()} pending error={null} />)
    expect(await screen.findByRole('button', { name: 'Đang bắt đầu…' })).toBeDisabled()
  })

  it('downloads to keep or fetches for this time, never offline (ACT-C-EXAM-DOWNLOAD-DOWNLOAD, ST-C-EXAM-DOWNLOAD-OPEN)', async () => {
    const onFetch = vi.fn()
    const first = await renderWithRouter(<ExamDownloadDialog open onOpenChange={vi.fn()} onFetch={onFetch} online />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tải về máy' }))
    expect(onFetch).toHaveBeenCalledWith(true)
    first.unmount()
    await renderWithRouter(<ExamDownloadDialog open onOpenChange={vi.fn()} onFetch={onFetch} online={false} />)
    expect(await screen.findByRole('button', { name: 'Làm khi có mạng' })).toBeDisabled()
  })
})
