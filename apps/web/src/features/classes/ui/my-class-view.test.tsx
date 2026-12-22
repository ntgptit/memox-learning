import { useState } from 'react'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { MyClassView, type MyClassRowItem, type MyClassViewProps } from './my-class-view'

const due = { kind: 'date', at: '2026-12-20T14:00:00Z' } as const
const todo: MyClassRowItem = { id: 'a1', examId: 'e1', title: 'Đề luyện tập 05, phần Đọc', mode: 'practice', end: { kind: 'todo' }, due, attemptsLeft: 2, score: null, policy: 'highest' }
const attempts: MyClassRowItem = { ...todo, id: 'a2', examId: 'e2', title: 'Thi thử Đọc, tuần 2', end: { kind: 'attempts', count: 2 } }
const done: MyClassRowItem = { ...todo, id: 'a3', examId: 'e3', title: 'Đề luyện tập 04, phần Nghe', end: { kind: 'done' }, score: '29/30' }
const locked: MyClassRowItem = { ...todo, id: 'a4', examId: 'e4', title: 'Đề luyện tập 06, phần Nghe', end: { kind: 'notOpen' }, due: { kind: 'opens', at: '2026-12-14T01:00:00Z' } }

const props = (patch: Partial<MyClassViewProps> = {}): MyClassViewProps => ({
  status: 'ready',
  onRetry: vi.fn(),
  name: 'Lớp Sơ cấp 2A',
  mark: '2A',
  illustration: { key: 7, seed: 'c1' },
  teacher: 'Cô Lan',
  joinedOn: '02/11',
  rows: [todo, attempts, done, locked],
  summary: { total: 4, todo: 1, next: due },
  mates: { status: 'hidden' },
  leave: { open: false, onOpenChange: vi.fn(), onConfirm: vi.fn(), pending: false },
  ...patch,
})

describe('MyClassView (S35, SCR-C-MY-CLASS)', () => {
  it('draws the picture the teacher chose at the head of the class page (ADR 0008 point 2, 0009)', async () => {
    const { container } = await renderWithRouter(<MyClassView {...props()} />)
    expect(container.querySelector('[data-part="band/cbanner/cmono"] [data-slot="cover-illustration"]')).toHaveAttribute('data-key', '7')
  })

  it('shows the obsidian class stage, telemetry pills, completion progress, and assignments with the first to do filled (ST-C-MY-CLASS-LOADED, ACT-C-MY-CLASS-OPEN, -BACK)', async () => {
    const { container } = await renderWithRouter(<MyClassView {...props()} />)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="band"]')).toHaveClass('bg-stage', 'bg-stage-class')
    expect(await screen.findByRole('heading', { level: 1, name: 'Lớp Sơ cấp 2A' })).toBeInTheDocument()
    expect(screen.getByText('Cô Lan dạy. Bạn vào lớp ngày 02/11.')).toBeInTheDocument()
    expect(screen.getByText('4 bài giao')).toBeInTheDocument()
    expect(screen.getByText('1 cần làm')).toBeInTheDocument()
    expect(screen.getByText('Hoàn thành 2/4 bài')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Hoàn thành 2/4 bài' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('4 bài, 1 bài cần làm trước 20/12.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Đề luyện tập 05, phần Đọc.*còn 2 lượt.*Chưa làm.*Làm bài/s })).toHaveAttribute('href', '/exams/e1?assignment=a1')
    expect(container.querySelector('[data-part="rows/row"]')).toHaveClass('bg-surface-raised', 'rounded-4xl', 'shadow-card-rest')
    expect(screen.getByText('Làm bài')).toHaveClass('bg-primary')
    expect(screen.getByRole('link', { name: /Thi thử Đọc, tuần 2.*Luyện tập\. Hạn 20\/12, tính lượt cao nhất\..*2 lượt.*Kết quả/s })).toHaveAttribute('href', '/exams/e2?assignment=a2')
    expect(screen.getByRole('link', { name: /Đề luyện tập 04.*Điểm 29\/30.*Đã nộp.*Xem lại/s })).toHaveAttribute('href', '/exams/e3?assignment=a3')
    expect(screen.getByRole('link', { name: 'Lớp học' })).toHaveAttribute('href', '/classes')
    assertScreenContracts(container)
  })

  it('filters assignments between all, to-do and submitted, and resets from an empty filter', async () => {
    const { unmount } = await renderWithRouter(<MyClassView {...props()} />)
    const filterGroup = await screen.findByRole('group', { name: 'Lọc bài giao' })
    await userEvent.click(within(filterGroup).getByRole('button', { name: 'Cần làm' }))
    expect(screen.getByText('Đề luyện tập 05, phần Đọc')).toBeInTheDocument()
    expect(screen.queryByText('Đề luyện tập 04, phần Nghe')).toBeNull()
    await userEvent.click(within(filterGroup).getByRole('button', { name: 'Đã nộp' }))
    expect(screen.getByText('Đề luyện tập 04, phần Nghe')).toBeInTheDocument()
    expect(screen.queryByText('Đề luyện tập 05, phần Đọc')).toBeNull()
    unmount()
    await renderWithRouter(<MyClassView {...props({ rows: [done, locked], summary: { total: 2, todo: 0, next: null } })} />)
    expect(await screen.findByText('Đã xong hết bài')).toBeInTheDocument()
    const allDoneFilter = screen.getByRole('group', { name: 'Lọc bài giao' })
    await userEvent.click(within(allDoneFilter).getByRole('button', { name: 'Cần làm' }))
    expect(screen.getByText('Không có bài nào trong mục này.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(screen.getByText('Đề luyện tập 04, phần Nghe')).toBeInTheDocument()
  })

  it('omits the all-done telemetry pill when no assignment is completed yet (only scheduled or missed closed)', async () => {
    const missed: MyClassRowItem = { ...todo, id: 'a5', examId: 'e5', title: 'Đề đã đóng', end: { kind: 'closed' } }
    await renderWithRouter(<MyClassView {...props({ rows: [locked, missed], summary: { total: 2, todo: 0, next: null } })} />)
    expect(await screen.findByText('2 bài giao')).toBeInTheDocument()
    expect(screen.queryByText('Đã xong hết bài')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Lọc bài giao' })).toBeNull()
  })

  it('ignores stale filter state when the rows update so the filter bar hides', async () => {
    function Harness() {
      const [single, setSingle] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setSingle(true)}>
            Switch rows
          </button>
          <MyClassView {...props(single ? { rows: [todo], summary: { total: 1, todo: 1, next: due } } : {})} />
        </>
      )
    }
    await renderWithRouter(<Harness />)
    const filterGroup = await screen.findByRole('group', { name: 'Lọc bài giao' })
    await userEvent.click(within(filterGroup).getByRole('button', { name: 'Đã nộp' }))
    expect(screen.queryByText('Đề luyện tập 05, phần Đọc')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Switch rows' }))
    expect(screen.queryByRole('group', { name: 'Lọc bài giao' })).toBeNull()
    expect(screen.getByText('Đề luyện tập 05, phần Đọc')).toBeInTheDocument()
  })

  it('locks one not open yet (ST-C-MY-CLASS-SCHEDULED) and has no filled button when nothing is to do (ST-C-MY-CLASS-ALL-DONE)', async () => {
    await renderWithRouter(<MyClassView {...props({ rows: [done, locked], summary: { total: 2, todo: 0, next: null } })} />)
    expect(await screen.findByText('Chưa mở')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Đề luyện tập 06/ })).toBeNull()
    expect(screen.getByText('2 bài, không còn bài cần làm.')).toBeInTheDocument()
    expect(screen.queryByText('Làm bài')).toBeNull()
  })

  it('says when the teacher has given nothing (ST-C-MY-CLASS-EMPTY)', async () => {
    await renderWithRouter(<MyClassView {...props({ rows: [], summary: { total: 0, todo: 0, next: null } })} />)
    expect(await screen.findByText('Giáo viên chưa giao bài nào.')).toBeInTheDocument()
  })

  it('leaves the class from the ⋯ menu after a confirmation (ACT-C-MY-CLASS-MENU, -LEAVE, ST-C-MY-CLASS-LEAVE)', async () => {
    const onOpenChange = vi.fn()
    const first = await renderWithRouter(<MyClassView {...props({ leave: { open: false, onOpenChange, onConfirm: vi.fn(), pending: false } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý lớp của tôi' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Rời lớp' }))
    expect(onOpenChange).toHaveBeenCalledWith(true)
    first.unmount()
    const onConfirm = vi.fn()
    await renderWithRouter(<MyClassView {...props({ leave: { open: true, onOpenChange, onConfirm, pending: false } })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Rời Lớp Sơ cấp 2A?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rời lớp' }))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('shows the classmates as non-badge chips inside a bento card, four first then all (ST-C-MY-CLASS-CLASSMATES, ACT-C-MY-CLASS-MATES), and their read failure', async () => {
    const names = ['Hà', 'Tuấn', 'Nam', 'Quân', 'Linh', 'Phúc']
    const first = await renderWithRouter(<MyClassView {...props({ mates: { status: 'ready', strip: { letters: ['H', 'T', 'N', 'Q'], more: '+2' }, names } })} />)
    expect(await screen.findByRole('heading', { name: 'Bạn cùng lớp (6)' })).toBeInTheDocument()
    const matesSection = screen.getByRole('region', { name: 'Bạn cùng lớp (6)' })
    expect(matesSection).toHaveClass('bg-surface-raised', 'rounded-4xl')
    expect(matesSection.querySelector('[data-slot="badge"]')).toBeNull()
    expect(screen.getByText('6 học viên')).toBeInTheDocument()
    expect(screen.queryByText('Phúc')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Xem cả 6' }))
    expect(screen.getByText('Phúc')).toBeInTheDocument()
    assertScreenContracts(first.container)
    first.unmount()
    const onRetry = vi.fn()
    await renderWithRouter(<MyClassView {...props({ mates: { status: 'error', onRetry } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
    expect(screen.getByText('Đề luyện tập 05, phần Đọc')).toBeInTheDocument()
  })

  it('shows loading with framed skeletons, not found, error and offline (ST-C-MY-CLASS-LOADING, -NOT-FOUND, -ERROR, -OFFLINE)', async () => {
    const a = await renderWithRouter(<MyClassView {...props({ status: 'loading' })} />)
    const status = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(status).toBeInTheDocument()
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(a.container.querySelectorAll('.bg-surface-raised [data-slot="skeleton"]').length).toBeGreaterThan(0)
    assertScreenContracts(a.container)
    a.unmount()
    const b = await renderWithRouter(<MyClassView {...props({ status: 'notFound' })} />)
    expect(await screen.findByText('Không mở được lớp này')).toBeInTheDocument()
    b.unmount()
    const c = await renderWithRouter(<MyClassView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được lớp')).toBeInTheDocument()
    c.unmount()
    await renderWithRouter(<MyClassView {...props({ status: 'offline' })} />)
    expect(await screen.findByText('Cần có mạng để xem lớp')).toBeInTheDocument()
  })
})
