import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AssignmentResultsView, type AssignmentResultsViewProps, type ResultRow } from './assignment-results-view'
import { DecideAttemptSheet } from './decide-attempt-sheet'
import { EditTargetsSheet } from './edit-targets-sheet'

const done: ResultRow = { userId: 'u1', name: 'Hà Linh', initials: 'HL', inClass: true, status: 'done', attempts: 2, pendingCount: 0, submittedAt: '2026-12-09T12:40:00Z', late: false, score: '36 / 40' }
const waiting: ResultRow = { ...done, userId: 'u2', name: 'Tuấn', initials: 'T', status: 'pending', attempts: 2, pendingCount: 2, score: null }
const idle: ResultRow = { ...done, userId: 'u3', name: 'Quang', initials: 'Q', status: 'not_started', attempts: 0, submittedAt: null, score: null }
const left: ResultRow = { ...done, userId: 'u4', name: 'Minh Anh', initials: 'MA', inClass: false, attempts: 1, score: '28 / 40' }

const props = (patch: Partial<AssignmentResultsViewProps> = {}): AssignmentResultsViewProps => ({
  status: 'ready',
  onRetry: vi.fn(),
  classId: 'c1',
  className: 'Lớp Sơ cấp 2A',
  title: 'Đề luyện tập 05, phần Đọc',
  mode: 'practice',
  due: { kind: 'date', at: '2026-12-20T14:00:00Z' },
  policy: 'highest',
  revoked: false,
  stats: { done: 12, pending: 1, notStarted: 5, total: 18 },
  filter: 'all',
  onFilterChange: vi.fn(),
  rows: [done, waiting, idle, left],
  onDecide: vi.fn(),
  onPolicy: vi.fn(),
  onTargets: vi.fn(),
  revoke: { open: false, onOpenChange: vi.fn(), onConfirm: vi.fn(), pending: false },
  sheets: null,
  ...patch,
})

describe('AssignmentResultsView (S48, SCR-C-ASSIGNMENT-RESULTS)', () => {
  it('shows the three figures, the filter and each learner: score, waiting with Duyệt, not started, left (ST-C-ASSIGNMENT-RESULTS-LOADED, -PENDING, ACT-…-DECIDE)', async () => {
    const onDecide = vi.fn()
    const onFilterChange = vi.fn()
    const { container } = await renderWithRouter(<AssignmentResultsView {...props({ onDecide, onFilterChange })} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Đề luyện tập 05, phần Đọc' })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText(/Luyện tập\. .*\. Tính lượt cao nhất\./)).toBeInTheDocument()
    const stats = screen.getByRole('region', { name: 'Tổng quan bài giao' })
    expect(within(stats).getByText('12')).toBeInTheDocument()
    expect(within(stats).getByText('chờ duyệt')).toBeInTheDocument()
    expect(within(stats).getByText('Tỷ lệ nộp bài')).toBeInTheDocument()
    expect(within(stats).getByText('Phân bố điểm')).toBeInTheDocument()
    expect(within(stats).getByText('67%')).toBeInTheDocument()
    expect(within(stats).getByText('Từ 80%')).toBeInTheDocument()
    expect(within(stats).getByText('60–<80%')).toBeInTheDocument()
    expect(screen.getByText('36 / 40')).toBeInTheDocument()
    expect(screen.getByText(/2 lượt, 2 lượt chờ duyệt/)).toBeInTheDocument()
    expect(screen.getByText(/Đã rời lớp|đã rời lớp, 1 lượt/)).toBeInTheDocument()
    const idleItem = screen.getByText('Quang').closest('li')!
    expect(within(idleItem).getAllByText('Chưa làm')).toHaveLength(1)
    const reviewButton = screen.getByRole('button', { name: 'Duyệt lượt của Tuấn' })
    expect(reviewButton).not.toHaveClass('bg-primary')
    await userEvent.click(reviewButton)
    expect(onDecide).toHaveBeenCalledWith('u2')
    await userEvent.click(screen.getByRole('button', { name: 'Chờ duyệt, 1' }))
    expect(onFilterChange).toHaveBeenCalledWith('pending')
    expect(screen.getByRole('link', { name: 'Lớp Sơ cấp 2A' })).toHaveAttribute('href', '/teach/classes/c1')
  })

  it('changes the policy, the learners and revokes from the ⋯ menu (ACT-C-ASSIGNMENT-RESULTS-TARGETS, -REVOKE, ST-…-REVOKE)', async () => {
    const onPolicy = vi.fn()
    const onOpenChange = vi.fn()
    const first = await renderWithRouter(<AssignmentResultsView {...props({ onPolicy, revoke: { open: false, onOpenChange, onConfirm: vi.fn(), pending: false } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý bài giao' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tính lượt đầu' }))
    expect(onPolicy).toHaveBeenCalledWith('first')
    await userEvent.click(screen.getByRole('button', { name: 'Quản lý bài giao' }))
    await userEvent.click(screen.getByRole('button', { name: 'Thu hồi bài' }))
    expect(onOpenChange).toHaveBeenCalledWith(true)
    first.unmount()
    const onConfirm = vi.fn()
    await renderWithRouter(<AssignmentResultsView {...props({ revoke: { open: true, onOpenChange, onConfirm, pending: false } })} />)
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Thu hồi bài' }))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('shows the outline Duyệt button and existing score when a submitted learner also has pendingCount > 0', async () => {
    const onDecide = vi.fn()
    const doneWithPending: ResultRow = { ...done, userId: 'u5', name: 'Lan', initials: 'L', status: 'done', pendingCount: 1, score: '34 / 40' }
    await renderWithRouter(<AssignmentResultsView {...props({ rows: [doneWithPending], onDecide })} />)
    const lanRow = (await screen.findByText('Lan')).closest('li')!
    expect(within(lanRow).getByText('34 / 40')).toBeInTheDocument()
    const button = within(lanRow).getByRole('button', { name: 'Duyệt lượt của Lan' })
    expect(button).not.toHaveClass('bg-primary')
    await userEvent.click(button)
    expect(onDecide).toHaveBeenCalledWith('u5')
  })

  it('is read-only once revoked, and says when a filter is empty (ST-C-ASSIGNMENT-RESULTS-REVOKED, -FILTERED-EMPTY); not found and error', async () => {
    const a = await renderWithRouter(<AssignmentResultsView {...props({ revoked: true, rows: [waiting] })} />)
    expect(await screen.findByText('Bài đã thu hồi: học viên không bắt đầu lượt mới được nữa.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Duyệt lượt/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Quản lý bài giao' })).toBeNull()
    a.unmount()
    const b = await renderWithRouter(<AssignmentResultsView {...props({ rows: [] })} />)
    expect(await screen.findByText('Không có học viên nào ở mục này.')).toBeInTheDocument()
    b.unmount()
    const c = await renderWithRouter(<AssignmentResultsView {...props({ status: 'notFound' })} />)
    expect(await screen.findByText('Không mở được bài giao này')).toBeInTheDocument()
    c.unmount()
    await renderWithRouter(<AssignmentResultsView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được kết quả')).toBeInTheDocument()
  })

  it('offers the Đã làm filter, searches learners by name (diacritic-insensitive), and resets no-match', async () => {
    const onFilterChange = vi.fn()
    await renderWithRouter(<AssignmentResultsView {...props({ onFilterChange })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Đã làm, 12' }))
    expect(onFilterChange).toHaveBeenCalledWith('done')
    const search = screen.getByRole('textbox', { name: 'Tìm học viên trong lớp' })
    await userEvent.type(search, 'ha linh')
    expect(screen.getByText('Hà Linh')).toBeInTheDocument()
    expect(screen.queryByText('Tuấn')).toBeNull()
    await userEvent.clear(search)
    await userEvent.type(search, 'khong-co')
    expect(screen.getByText('Không có học viên nào khớp tìm kiếm.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(screen.getByText('Tuấn')).toBeInTheDocument()
  })
})

describe('DecideAttemptSheet (SCR-C-DECIDE-ATTEMPT)', () => {
  it('says why the attempt waits and decides it (ST-C-DECIDE-ATTEMPT-OPEN, -SUBMITTING, ACT-…-COUNT, -PERSONAL)', async () => {
    const onDecide = vi.fn()
    const view = renderWithIntl(<DecideAttemptSheet open onOpenChange={vi.fn()} name="Tuấn" note="left_class" receivedAt="2026-12-09T14:07:00Z" score="33 / 40" pending={null} onDecide={onDecide} />)
    assertScreenContracts(screen.getByRole('dialog'))
    expect(screen.getByRole('heading', { name: 'Duyệt lượt của Tuấn' })).toBeInTheDocument()
    expect(screen.getByText(/học viên đã rời lớp trước khi máy gửi lên/)).toBeInTheDocument()
    expect(screen.getByText('33 / 40')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tính lượt này' }))
    expect(onDecide).toHaveBeenCalledWith('count')
    await userEvent.click(screen.getByRole('button', { name: 'Không tính' }))
    expect(onDecide).toHaveBeenCalledWith('personal')
    view.unmount()
    renderWithIntl(<DecideAttemptSheet open onOpenChange={vi.fn()} name="Tuấn" note="weird" receivedAt={null} score={null} pending="count" onDecide={vi.fn()} />)
    expect(screen.getByText('Server không xác minh được thời điểm bắt đầu của lượt này.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tính lượt này' })).toBeDisabled()
  })
})

describe('EditTargetsSheet (SCR-C-EDIT-TARGETS)', () => {
  it('ticks the learners and saves (ACT-C-EDIT-TARGETS-PICK, -SAVE), says a refusal, and a failed read (ST-C-EDIT-TARGETS-LOAD-FAILED)', async () => {
    const onChosenChange = vi.fn()
    const onSave = vi.fn()
    const view = renderWithIntl(
      <EditTargetsSheet open onOpenChange={vi.fn()} status="ready" onRetry={vi.fn()} members={[{ userId: 'u1', name: 'Tuấn' }, { userId: 'u2', name: 'Ngọc' }]} chosen={new Set(['u1'])} onChosenChange={onChosenChange} error="Không đổi được" pending={false} onSave={onSave} />,
    )
    assertScreenContracts(screen.getByRole('dialog'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ngọc' }))
    expect(onChosenChange).toHaveBeenCalledWith(new Set(['u1', 'u2']))
    expect(screen.getByRole('alert')).toHaveTextContent('Không đổi được')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu · 1 học viên' }))
    expect(onSave).toHaveBeenCalled()
    view.unmount()
    renderWithIntl(<EditTargetsSheet open onOpenChange={vi.fn()} status="error" onRetry={vi.fn()} members={[]} chosen={new Set()} onChosenChange={vi.fn()} error={null} pending={false} onSave={vi.fn()} />)
    expect(screen.getByText('Không tải được lớp')).toBeInTheDocument()
  })
})
