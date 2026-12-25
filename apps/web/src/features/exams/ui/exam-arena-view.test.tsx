import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ArenaEvent, ArenaStandings } from '../data/exam-arena'
import { buildArenaCertificateData, formatPercentileSummary } from '../domain/exam-arena'

import { ExamArenaView, type ExamArenaViewProps } from './exam-arena-view'

const EVENT: ArenaEvent = {
  id: 'ev-1',
  examId: 'ex-1',
  examTitle: 'TOPIK I · Đề số 1',
  versionId: 'v-1',
  title: 'Đấu trường tuần 12',
  startsAt: '2026-12-16T08:00:00Z',
  endsAt: '2026-12-16T12:00:00Z',
  status: 'live',
  participantCount: 42,
  submittedCount: 18,
  myEntry: null,
}

const STANDINGS: ArenaStandings = {
  eventId: 'ev-1',
  status: 'live',
  participantCount: 42,
  submittedCount: 18,
  averageScore: 142,
  topScore: 196,
  maxScore: 200,
  myEntry: {
    id: 'en-1',
    eventId: 'ev-1',
    attemptId: 'att-1',
    totalScore: 176,
    maxScore: 200,
    durationMs: 2_400_000,
    publicOptIn: false,
    displayName: '',
    joinedAt: '2026-12-16T08:05:00Z',
    submittedAt: '2026-12-16T09:10:00Z',
  },
  myRank: 3,
  myPercentile: 88.9,
  histogram: [
    { from: 100, to: 149, count: 6 },
    { from: 150, to: 200, count: 12 },
  ],
  leaderboard: [
    { rank: 1, displayName: 'Minh Anh', totalScore: 196, maxScore: 200, durationMs: 2_100_000, isMe: false },
    { rank: 3, displayName: null, totalScore: 176, maxScore: 200, durationMs: 2_400_000, isMe: true },
  ],
}

function makeProps(overrides: Partial<ExamArenaViewProps> = {}): ExamArenaViewProps {
  return {
    status: 'ready',
    online: true,
    events: [EVENT],
    selectedEvent: EVENT,
    phase: { status: 'live', msUntilStart: 0, msUntilEnd: 3_600_000 },
    standingsStatus: 'ready',
    standings: STANDINGS,
    summary: formatPercentileSummary(STANDINGS.myPercentile),
    certificate: buildArenaCertificateData({
      eventTitle: EVENT.title,
      examTitle: EVENT.examTitle,
      displayName: null,
      totalScore: 176,
      maxScore: 200,
      rank: 3,
      participantCount: 18,
      percentile: 88.9,
      submittedAt: '2026-12-16T09:10:00Z',
    }),
    eligibleAttempts: [{ attemptId: 'att-1', submittedAt: '2026-12-16T09:00:00Z', totalScore: 176, maxScore: 200 }],
    action: 'idle',
    failed: false,
    onSelectEvent: vi.fn(),
    onJoin: vi.fn(async () => true),
    onSubmitAttempt: vi.fn(async () => null),
    onRetry: vi.fn(),
    ...overrides,
  }
}

describe('ExamArenaView (SCR-C-EXAM-ARENA)', () => {
  it('defaults to anonymous join and reveals display name only when public opt-in is toggled', async () => {
    const onJoin = vi.fn(async () => true)
    await renderWithRouter(<ExamArenaView {...makeProps({ onJoin })} />)

    expect(await screen.findByText('Đấu trường thi')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Nhập tên muốn hiển thị…')).not.toBeInTheDocument()

    const optIn = screen.getByRole('switch')
    fireEvent.click(optIn)

    const input = screen.getByPlaceholderText('Nhập tên muốn hiển thị…')
    fireEvent.change(input, { target: { value: 'Lan Phương' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký tham gia' }))

    expect(onJoin).toHaveBeenCalledWith({ publicOptIn: true, displayName: 'Lan Phương' })
  })

  it('renders percentile summary, histogram, anonymized leaderboard, and certificate', async () => {
    const { container } = await renderWithRouter(<ExamArenaView {...makeProps()} />)

    expect((await screen.findAllByText(/Bạn cao hơn.*thí sinh/)).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByLabelText('Biểu đồ phân bố điểm số của đợt thi')).toBeInTheDocument()
    expect(screen.getAllByText('Thí sinh ẩn danh').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Chứng nhận thành tích')).toBeInTheDocument()
    expect(container.firstElementChild).toHaveClass('bg-background')
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('.bg-surface-tint')).toBeNull()
    assertScreenContracts(container)
  })

  it('counts down in the language of the app, with whole days written as words', async () => {
    const days = 2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5_000
    const { container } = await renderWithRouter(<ExamArenaView {...makeProps({ phase: { status: 'scheduled', msUntilStart: days, msUntilEnd: days } })} />)
    expect((await screen.findAllByText('Mở sau 2 ngày 03:04:05')).length).toBeGreaterThan(0)
    assertScreenContracts(container)
  })

  it('counts down under a day as hours, minutes and seconds', async () => {
    await renderWithRouter(<ExamArenaView {...makeProps()} />)
    expect((await screen.findAllByText('Còn 01:00:00')).length).toBeGreaterThan(0)
  })

  it('renders empty state when no events exist', async () => {
    const emptyView = await renderWithRouter(<ExamArenaView {...makeProps({ events: [], selectedEvent: null, standings: null, summary: null, certificate: null })} />)
    expect(await screen.findByText('Chưa có đợt thi nào đang mở')).toBeInTheDocument()
    expect(emptyView.container.firstElementChild).toHaveClass('bg-background')
    expect(emptyView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()

    const loadingView = await renderWithRouter(<ExamArenaView {...makeProps({ status: 'loading' })} />)
    assertScreenContracts(loadingView.container)
    loadingView.unmount()

    const errorView = await renderWithRouter(<ExamArenaView {...makeProps({ status: 'error', online: false })} />)
    assertScreenContracts(errorView.container)
  })
})
