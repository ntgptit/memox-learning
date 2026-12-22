import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { MyClassesView, type MyAssignmentRow, type MyClassTicketItem } from './my-classes-view'

const today = new Date()
today.setHours(21, 0, 0, 0)
const todo: MyAssignmentRow = {
  id: 'a1',
  examId: 'e1',
  title: 'Đề luyện tập 05, phần Đọc',
  className: 'Lớp Sơ cấp 2A',
  teacher: 'cô Lan',
  mode: 'practice',
  attemptsLeft: 2,
  kind: 'todo',
  due: { kind: 'today', at: today.toISOString() },
  tileAt: today.toISOString(),
}
const second: MyAssignmentRow = { ...todo, id: 'a2', examId: 'e2', title: 'Thi thử TOPIK II kỳ 96', mode: 'mock', attemptsLeft: null, due: { kind: 'date', at: '2026-12-31T10:00:00Z' } }
const notOpen: MyAssignmentRow = { ...todo, id: 'a3', examId: 'e3', title: 'Đề luyện tập 06, phần Nghe', kind: 'notOpen', due: { kind: 'opens', at: '2026-12-14T01:00:00Z' } }
const ticket: MyClassTicketItem = { id: 'c1', name: 'Lớp Sơ cấp 2A', teacher: 'Cô Lan', mark: '2A', next: { title: 'Đề luyện tập 05, phần Đọc', due: todo.due } }
const secondTicket: MyClassTicketItem = { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', teacher: null, mark: 'T2', next: null }

const base = { onRetry: vi.fn(), onJoin: vi.fn(), dialog: null }

describe('MyClassesView (S34, SCR-C-MY-CLASSES)', () => {
  it('lists what is to do, the first Làm bài filled, then the class tickets and the privacy line (ST-C-MY-CLASSES-LOADED, ACT-C-MY-CLASSES-DO-ASSIGNMENT, -OPEN-CLASS)', async () => {
    const onJoin = vi.fn()
    const { container } = await renderWithRouter(<MyClassesView {...base} onJoin={onJoin} status="ready" rows={[todo, second, notOpen]} tickets={[ticket, secondTicket]} />)
    const first = await screen.findByRole('link', { name: /Đề luyện tập 05, phần Đọc.*Lớp Sơ cấp 2A, cô Lan\. Luyện tập, còn 2 lượt\..*Hạn 21:00 hôm nay.*Làm bài/s })
    expect(first).toHaveAttribute('href', '/exams/e1?assignment=a1')
    expect(screen.getByRole('link', { name: /Thi thử TOPIK II kỳ 96.*Làm bài thi\./s })).toHaveAttribute('href', '/exams/e2?assignment=a2')
    const buttons = screen.getAllByText('Làm bài')
    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toHaveClass('bg-primary')
    expect(buttons[1]).not.toHaveClass('bg-primary')
    const classLink = screen.getByRole('link', { name: 'Lớp: Lớp Sơ cấp 2A' })
    expect(classLink).toHaveAttribute('href', '/classes/c1')
    expect(classLink).toHaveClass('h-full')
    expect(screen.getByRole('link', { name: 'Lớp: Luyện thi TOPIK II tối thứ Ba' })).toHaveClass('h-full')
    expect(screen.getByText('Giáo viên và bạn cùng lớp chỉ thấy tên hiển thị của bạn, không thấy e-mail.')).toBeInTheDocument()
    const joinButtons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(joinButtons).toHaveLength(1)
    expect(joinButtons[0]).not.toHaveClass('bg-primary')
    await userEvent.click(joinButtons[0]!)
    expect(onJoin).toHaveBeenCalledTimes(1)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-class')
    expect(screen.getByText('2 lớp')).toBeInTheDocument()
    expect(screen.getByText('2 bài cần làm')).toBeInTheDocument()
    expect(container.querySelector('[data-part="sec"]')).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(container.querySelector('[data-part="sec-2/g2"]')).toHaveClass('lg:grid-cols-2')
    expect(container.querySelector('[data-part="tip"]')).toHaveClass('bg-pillar-class', 'py-4')
    assertScreenContracts(container)
  })

  it('paints every row and ticket in the class mint and names the class in words, so colour is not the only cue (M24 P4, WCAG 1.4.1)', async () => {
    const other: MyAssignmentRow = { ...second, className: 'Luyện thi TOPIK II tối thứ Ba', teacher: null }
    const { container } = await renderWithRouter(<MyClassesView {...base} status="ready" rows={[todo, other]} tickets={[ticket]} />)
    await screen.findAllByText('Đề luyện tập 05, phần Đọc')
    const tiles = container.querySelectorAll('[data-part$="/rlead/dt"]')
    expect(tiles).toHaveLength(2)
    for (const tile of tiles) expect(tile).toHaveClass('bg-pillar-class')
    expect(screen.getByText(/^Luyện thi TOPIK II tối thứ Ba\. Làm bài thi/)).toBeInTheDocument()
    expect(screen.getByText('2A').parentElement).toHaveClass('bg-pillar-class')
  })

  it('shows one not open yet with its lock chip, without Làm bài and not as a link (ST-C-MY-CLASSES-NOT-OPEN)', async () => {
    await renderWithRouter(<MyClassesView {...base} status="ready" rows={[notOpen]} tickets={[ticket]} />)
    expect(await screen.findByText('Đề luyện tập 06, phần Nghe')).toBeInTheDocument()
    expect(screen.getByText(/^Mở lúc .*, 14\/12$/)).toBeInTheDocument()
    expect(screen.queryByText('Làm bài')).toBeNull()
    expect(screen.queryByRole('link', { name: /Đề luyện tập 06/ })).toBeNull()
    expect(screen.getByText('1 lớp')).toBeInTheDocument()
    expect(screen.getByText('Không có bài cần làm')).toBeInTheDocument()
    const joinButtons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(joinButtons).toHaveLength(1)
    expect(joinButtons[0]).toHaveClass('bg-primary')
  })

  it('says nothing is left to do when every row is done', async () => {
    await renderWithRouter(<MyClassesView {...base} status="ready" rows={[]} tickets={[ticket]} />)
    expect(await screen.findByText('Không còn bài nào cần làm.')).toBeInTheDocument()
    expect(screen.getByText('Không có bài cần làm')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vào lớp bằng mã' })).toHaveClass('bg-primary')
  })

  it('invites to join with a code when the learner is in no class, the only button (ST-C-MY-CLASSES-EMPTY, ACT-C-MY-CLASSES-JOIN)', async () => {
    const onJoin = vi.fn()
    const { container } = await renderWithRouter(<MyClassesView {...base} onJoin={onJoin} status="ready" rows={[]} tickets={[]} />)
    expect(await screen.findByText('Bạn chưa ở lớp nào')).toBeInTheDocument()
    expect(screen.queryByText('Bài giao cần làm')).toBeNull()
    expect(container.querySelector('[data-part="ph/meta"]')).toBeNull()
    expect(container.querySelector('[data-part="ph/btn"]')).toBeNull()
    const buttons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(buttons).toHaveLength(1)
    await userEvent.click(buttons[0]!)
    expect(onJoin).toHaveBeenCalled()
    assertScreenContracts(container)
  })

  it('shows one skeleton while reading, and the error or offline message with Thử lại (ST-C-MY-CLASSES-LOADING, -ERROR, -OFFLINE)', async () => {
    const onRetry = vi.fn()
    const first = await renderWithRouter(<MyClassesView {...base} status="loading" rows={[]} tickets={[]} />)
    const loading = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(loading).toBeInTheDocument()
    expect(loading).toHaveAttribute('aria-busy', 'true')
    expect(first.container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'loading')
    expect(first.container.querySelector('[data-part="band"]')).toHaveClass('bg-stage-class')
    expect(first.container.querySelector('[data-part="ph/meta"]')).toBeNull()
    assertScreenContracts(first.container)
    first.unmount()
    const secondRender = await renderWithRouter(<MyClassesView {...base} onRetry={onRetry} status="error" rows={[]} tickets={[]} />)
    expect(await screen.findByText('Không tải được lớp')).toBeInTheDocument()
    expect(secondRender.container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'error')
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
    expect(screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })).toHaveLength(1)
    secondRender.unmount()
    const thirdRender = await renderWithRouter(<MyClassesView {...base} status="offline" rows={[]} tickets={[]} />)
    expect(await screen.findByText('Cần có mạng để xem lớp')).toBeInTheDocument()
    expect(thirdRender.container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'error')
    expect(screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })).toHaveLength(1)
  })
})
