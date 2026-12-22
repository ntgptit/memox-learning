import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { DashboardStats } from '../data/dashboard-reader'
import type { DashboardState } from '../hooks/use-dashboard-stats'

import { DashboardScreen } from './dashboard-screen'

const hook = vi.hoisted(() => ({ state: { status: 'loading' } as DashboardState, reload: vi.fn(), online: true }))
vi.mock('../hooks/use-dashboard-stats', () => ({ useDashboardStats: () => ({ state: hook.state, reload: hook.reload }) }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => hook.online }))

const STATS: DashboardStats = {
  computedAt: '2026-12-10T08:30:00Z',
  accountsTotal: 1240,
  accountsNew7d: 38,
  accountsNew30d: 142,
  accountsDeactivated: 3,
  learnersActiveToday: 96,
  learnersActive7d: 412,
  learnersActive30d: 806,
  decksTotal: 2310,
  cardsTotal: 48250,
  cardsNew30d: 3120,
  sessions30d: 9870,
  deviceErrors24h: 7,
  deviceWarnings24h: 12,
  questionsInReview: 4,
  examsDraft: 2,
  supportWaiting: 5,
  accountsNewPrev7d: 31,
  learnersActivePrev7d: 389,
  sessions7d: 2410,
  sessionsPrev7d: 2205,
  examAttempts7d: 318,
  examAttemptsPrev7d: 342,
  ebookReads7d: 147,
  ebookReadsPrev7d: 120,
  commentsReported: 3,
  examReportsOpen: 6,
  ebooksDraft: 2,
  mediaDraft: 9,
  recentItems: [
    { kind: 'exam', id: 'ex-1', title: 'TOPIK II Mock 96', status: 'draft', updatedAt: '2026-12-10T08:00:00Z' },
    { kind: 'ebook', id: 'eb-1', title: 'Sơ cấp 1', status: 'published', updatedAt: '2026-12-10T07:00:00Z' },
  ],
  daily: Array.from({ length: 30 }, (_, index) => ({
    day: `2026-11-${String(index + 1).padStart(2, '0')}`,
    sessions: 300 + index,
    activeLearners: 100 + index,
    newCards: 50,
  })),
}
const QUIET: DashboardStats = {
  ...STATS,
  supportWaiting: 0,
  deviceErrors24h: 0,
  deviceWarnings24h: 0,
  examsDraft: 0,
  accountsDeactivated: 0,
  questionsInReview: 0,
  commentsReported: 0,
  examReportsOpen: 0,
  ebooksDraft: 0,
  mediaDraft: 0,
  recentItems: [],
}

beforeEach(() => {
  hook.reload.mockReset()
  hook.online = true
  hook.state = { status: 'loading' }
})

describe('DashboardScreen (SCR-A-DASHBOARD, ADM-102)', () => {
  it('announces the loading without the numbers (ST-A-DASHBOARD-LOADING)', async () => {
    await renderWithRouter(<DashboardScreen />, '/admin')
    expect(await screen.findByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Cần xử lý' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Làm mới' })).toBeDisabled()
  })

  it('leads with the triage strip, most urgent first, each card linking to its route (ST-A-DASHBOARD-LOADED, ACT-A-DASHBOARD-QUEUE)', async () => {
    hook.state = { status: 'ready', stats: STATS }
    const { container } = await renderWithRouter(<DashboardScreen />, '/admin')
    const queue = within(await screen.findByRole('region', { name: 'Cần xử lý' }))
    assertScreenContracts(container)
    const rows = queue.getAllByRole('listitem').map((row) => within(row).getByRole('link'))
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/admin/logs?level=error',
      '/admin/support',
      '/admin/stories/comments',
      '/admin/exams',
      '/admin/exams',
      '/admin/exams?state=draft',
      '/admin/ebooks',
      '/admin/content/media?state=draft',
      '/admin/users?status=deactivated',
    ])
    expect(rows[0]).toHaveTextContent('7lỗi từ thiết bị24 giờ qua, thêm 12 cảnh báo')
    expect(rows[1]).toHaveTextContent('5tin nhắn chờ trả lời')
    expect(document.querySelectorAll('[data-slot="button"][data-variant="default"]')).toHaveLength(0)
  })

  it('counts triage cards in English, one and many', async () => {
    hook.state = { status: 'ready', stats: { ...STATS, deviceErrors24h: 1 } }
    await renderWithRouter(<DashboardScreen />, '/admin', { locale: 'en' })
    const queue = within(await screen.findByRole('region', { name: 'Needs attention' }))
    const rows = queue.getAllByRole('listitem').map((row) => within(row).getByRole('link'))
    expect(rows[0]).toHaveTextContent(/^1device error[^s]/)
    expect(rows[1]).toHaveTextContent('5messages waiting for an answer')
  })

  it('renders 4 KPI pulse cards with percent deltas, recent items, and content totals', async () => {
    hook.state = { status: 'ready', stats: STATS }
    await renderWithRouter(<DashboardScreen />, '/admin')
    const kpiRegion = within(await screen.findByRole('region', { name: 'Nhịp độ 7 ngày qua' }))
    expect(kpiRegion.getByText('412')).toBeInTheDocument()
    expect(kpiRegion.getByText('+6%')).toBeInTheDocument()
    expect(kpiRegion.getByText('Hôm nay 96, 30 ngày 806')).toBeInTheDocument()
    expect(kpiRegion.getByText('-7%')).toBeInTheDocument()

    const recent = within(screen.getByRole('region', { name: 'Làm tiếp nội dung vừa chạm' }))
    expect(recent.getByRole('link', { name: /TOPIK II Mock 96/ }).getAttribute('href')).toBe('/admin/exams/ex-1')
    expect(recent.getByRole('link', { name: /Sơ cấp 1/ }).getAttribute('href')).toBe('/admin/ebooks/eb-1')

    const content = within(screen.getByRole('region', { name: 'Nội dung và phiên học' }))
    expect(content.getByText('2.310')).toBeInTheDocument()
    expect(content.getByText('3.120 thẻ mới trong 30 ngày')).toBeInTheDocument()
    expect(content.getByText('9.870')).toBeInTheDocument()
    expect(screen.getByText(/^Tính lúc /)).toBeInTheDocument()
  })

  it('switches the multi-series chart across learners, sessions, new cards, all, and 14d/30d (ACT-A-DASHBOARD-CHART)', async () => {
    hook.state = { status: 'ready', stats: STATS }
    await renderWithRouter(<DashboardScreen />, '/admin')
    expect(await screen.findByText('Người học hoạt động mỗi ngày')).toBeInTheDocument()
    expect(screen.getByText('Tổng 30 ngày: 3.435')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Phiên học' }))
    expect(screen.getByText('Phiên học mỗi ngày')).toBeInTheDocument()
    expect(screen.getByText('Tổng 30 ngày: 9.435')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thẻ mới' }))
    expect(screen.getByText('Thẻ mới mỗi ngày')).toBeInTheDocument()
    expect(screen.getByText('Tổng 30 ngày: 1.500')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '14 ngày' }))
    expect(screen.getByText('Tổng 30 ngày: 700')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tổng hợp' }))
    expect(screen.getByText('Hoạt động hằng ngày')).toBeInTheDocument()
  })

  it('collapses the triage strip to a compact green status bar when quiet (ST-A-DASHBOARD-EMPTY)', async () => {
    hook.state = { status: 'ready', stats: QUIET }
    await renderWithRouter(<DashboardScreen />, '/admin')
    expect(await screen.findByRole('status')).toHaveTextContent('Không có việc cần xử lý')
    expect(screen.getByText('Không có lỗi thiết bị, câu hỏi chờ duyệt, đề nháp hay tài khoản bị vô hiệu hoá.')).toBeInTheDocument()
  })

  it('offers the quick links to users, exams and logs (ACT-A-DASHBOARD-QUICK)', async () => {
    hook.state = { status: 'ready', stats: QUIET }
    await renderWithRouter(<DashboardScreen />, '/admin')
    expect((await screen.findByRole('link', { name: 'Người dùng' })).getAttribute('href')).toBe('/admin/users')
    expect(screen.getAllByRole('link', { name: 'Đề thi' }).some((link) => link.getAttribute('href') === '/admin/exams')).toBe(true)
    expect(screen.getByRole('link', { name: 'Nhật ký lỗi' }).getAttribute('href')).toBe('/admin/logs')
  })

  it('reports a failed load with a retry, and Làm mới computes again (ST-A-DASHBOARD-ERROR, ACT-A-DASHBOARD-REFRESH)', async () => {
    hook.state = { status: 'error' }
    await renderWithRouter(<DashboardScreen />, '/admin')
    expect(await screen.findByText('Không tải được số liệu.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    await userEvent.click(screen.getByRole('button', { name: 'Làm mới' }))
    expect(hook.reload).toHaveBeenCalledTimes(2)
  })

  it('tells an offline failure apart and keeps the retry (ST-A-DASHBOARD-OFFLINE)', async () => {
    hook.state = { status: 'error' }
    hook.online = false
    await renderWithRouter(<DashboardScreen />, '/admin')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Kiểm tra kết nối rồi thử lại.')
    expect(alert.querySelector('svg')).not.toBeNull()
  })
})
