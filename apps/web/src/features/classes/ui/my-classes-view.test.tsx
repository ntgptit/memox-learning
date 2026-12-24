import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { MyAssignmentRow, MyClassesStage, MyClassTicketItem } from './my-classes-types'
import { MyClassesView } from './my-classes-view'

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
const second: MyAssignmentRow = { ...todo, id: 'a2', examId: 'e2', title: 'Thi thử TOPIK II kỳ 96', className: 'Luyện thi TOPIK II tối thứ Ba', teacher: null, mode: 'mock', attemptsLeft: null, due: { kind: 'date', at: '2026-12-31T10:00:00Z' } }
const notOpen: MyAssignmentRow = { ...todo, id: 'a3', examId: 'e3', title: 'Đề luyện tập 06, phần Nghe', kind: 'notOpen', due: { kind: 'opens', at: '2026-12-14T01:00:00Z' } }
const ticket: MyClassTicketItem = { id: 'c1', name: 'Lớp Sơ cấp 2A', teacher: 'Cô Lan', mark: '2A', next: { title: 'Đề luyện tập 05, phần Đọc', due: todo.due } }
const secondTicket: MyClassTicketItem = { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', teacher: null, mark: 'T2', next: null }
const first: MyClassesStage = { kind: 'todo', row: todo, todoCount: 2 }
const clear: MyClassesStage = { kind: 'clear' }

const base = { onRetry: vi.fn(), onJoin: vi.fn(), dialog: null, stage: clear, rows: [], tickets: [] }

const matchMedia = window.matchMedia

function onDesktop() {
  window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
}

function follows(before: Element | null, after: Element | null): boolean {
  if (before === null || after === null) return false
  return (before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

describe('MyClassesView (S34, SCR-C-MY-CLASSES)', () => {
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('is a flat page: the dark block first, then the other assignments, the classes and the privacy line, with one filled button (ST-C-MY-CLASSES-LOADED)', async () => {
    const onJoin = vi.fn()
    const { container } = await renderWithRouter(<MyClassesView {...base} onJoin={onJoin} status="ready" stage={first} rows={[second, notOpen]} tickets={[ticket, secondTicket]} />)
    const band = container.querySelector('[data-part="band"]')
    expect(await screen.findByRole('link', { name: 'Làm bài' })).toHaveAttribute('href', '/exams/e1?assignment=a1')
    expect(container.querySelector('[data-launch-state]')).toHaveClass('bg-background')
    expect(container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'ready')
    expect(screen.getByRole('heading', { level: 1, name: 'Lớp học' })).toHaveClass('sr-only')
    expect(screen.getAllByText('Làm bài')).toHaveLength(1)
    expect(container.querySelectorAll('.bg-primary')).toHaveLength(1)
    const others = container.querySelector('[data-part="sec"]')
    const classes = container.querySelector('[data-part="sec-2"]')
    const tip = container.querySelector('[data-part="tip"]')
    expect(follows(band, others)).toBe(true)
    expect(follows(others, classes)).toBe(true)
    expect(follows(classes, tip)).toBe(true)
    expect(screen.getByRole('heading', { level: 2, name: 'Bài giao khác' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Lớp của tôi' })).toBeInTheDocument()
    expect(container.querySelector('.bg-surface-raised')).toBeNull()
    expect(container.querySelector('.bg-surface-tint')).toBeNull()
    expect(tip).toHaveTextContent('Giáo viên và bạn cùng lớp chỉ thấy tên hiển thị của bạn, không thấy e-mail.')
    expect(tip).not.toHaveClass('bg-pillar-class')
    const joinButtons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(joinButtons).toHaveLength(1)
    expect(joinButtons[0]).not.toHaveClass('bg-primary')
    expect(classes).toContainElement(joinButtons[0]!)
    await userEvent.click(joinButtons[0]!)
    expect(onJoin).toHaveBeenCalledTimes(1)
    assertScreenContracts(container)
  })

  it('makes each other assignment to do one link naming its class in words, in the class mint (ACT-C-MY-CLASSES-DO-ASSIGNMENT, M24 P4, WCAG 1.4.1)', async () => {
    const { container } = await renderWithRouter(<MyClassesView {...base} status="ready" stage={first} rows={[second]} tickets={[ticket]} />)
    const row = await screen.findByRole('link', { name: /Thi thử TOPIK II kỳ 96.*Luyện thi TOPIK II tối thứ Ba\. Làm bài thi\..*Hạn 31\/12/s })
    expect(row).toHaveAttribute('href', '/exams/e2?assignment=a2')
    expect(row).toHaveClass('min-h-20')
    const tiles = container.querySelectorAll('[data-part$="/rlead/dt"]')
    expect(tiles).toHaveLength(1)
    expect(tiles[0]).toHaveClass('bg-pillar-class')
  })

  it('shows one not open yet with its lock chip, not as a link, under its own title when nothing else is left (ST-C-MY-CLASSES-NOT-OPEN, -CLEAR)', async () => {
    await renderWithRouter(<MyClassesView {...base} status="ready" stage={clear} rows={[notOpen]} tickets={[ticket]} />)
    expect(await screen.findByText('Đề luyện tập 06, phần Nghe')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Không còn bài nào cần làm' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Bài chưa mở' })).toBeInTheDocument()
    expect(screen.getByText(/^Mở lúc .*, 14\/12$/)).toBeInTheDocument()
    expect(screen.queryByText('Làm bài')).toBeNull()
    expect(screen.queryByRole('link', { name: /Đề luyện tập 06/ })).toBeNull()
    const joinButtons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(joinButtons).toHaveLength(1)
    expect(joinButtons[0]).not.toHaveClass('bg-primary')
  })

  it('leaves out the list of other assignments when the block holds the only one', async () => {
    const { container } = await renderWithRouter(<MyClassesView {...base} status="ready" stage={{ kind: 'todo', row: todo, todoCount: 1 }} rows={[]} tickets={[ticket]} />)
    expect(await screen.findByRole('link', { name: 'Làm bài' })).toBeInTheDocument()
    expect(container.querySelector('[data-part="sec"]')).toBeNull()
    expect(screen.queryByRole('heading', { level: 2, name: 'Bài giao khác' })).toBeNull()
  })

  it('lists each class as one row on a phone: mark, name, teacher (ACT-C-MY-CLASSES-OPEN-CLASS)', async () => {
    const { container } = await renderWithRouter(<MyClassesView {...base} status="ready" stage={first} rows={[]} tickets={[ticket, secondTicket]} />)
    const row = await screen.findByRole('link', { name: 'Lớp: Lớp Sơ cấp 2A' })
    expect(row).toHaveAttribute('href', '/classes/c1')
    expect(row).toHaveClass('min-h-20')
    expect(row).toHaveTextContent('Cô Lan')
    expect(screen.getByText('2A')).toHaveClass('bg-pillar-class')
    expect(screen.getByRole('link', { name: 'Lớp: Luyện thi TOPIK II tối thứ Ba' })).toHaveAttribute('href', '/classes/c2')
    expect(container.querySelectorAll('[data-slot="class-ticket"]')).toHaveLength(0)
  })

  it('draws each class as a ticket from 768 px, three a row from 1024 px, and shows the page name', async () => {
    onDesktop()
    const { container } = await renderWithRouter(<MyClassesView {...base} status="ready" stage={first} rows={[second]} tickets={[ticket, secondTicket]} />)
    expect(await screen.findByRole('link', { name: 'Lớp: Lớp Sơ cấp 2A' })).toHaveAttribute('href', '/classes/c1')
    expect(container.querySelectorAll('[data-slot="class-ticket"]')).toHaveLength(2)
    expect(container.querySelector('[data-part="sec-2/g2"]')).toHaveClass('md:grid-cols-2', 'lg:grid-cols-3')
    expect(screen.getByText(/^Bài giao:/)).toHaveTextContent('Bài giao: Đề luyện tập 05, phần Đọc')
    expect(screen.getByRole('heading', { level: 1, name: 'Lớp học' })).not.toHaveClass('sr-only')
  })

  it('invites to join with a code when the learner is in no class, the only button and the filled one, in the dark block (ST-C-MY-CLASSES-EMPTY, ACT-C-MY-CLASSES-JOIN)', async () => {
    const onJoin = vi.fn()
    const { container } = await renderWithRouter(<MyClassesView {...base} onJoin={onJoin} status="ready" />)
    expect(await screen.findByText('Bạn chưa ở lớp nào')).toBeInTheDocument()
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('bg-stage', 'bg-stage-class')
    expect(band!.querySelector('[data-slot="cover-illustration"][data-key="19"]')).not.toBeNull()
    expect(band).toContainElement(screen.getByRole('button', { name: 'Vào lớp bằng mã' }))
    expect(screen.getByText(/chỉ thấy tên hiển thị của bạn/)).toBeInTheDocument()
    expect(screen.queryByText('Lớp của tôi')).toBeNull()
    const buttons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(buttons).toHaveLength(1)
    expect(buttons[0]).toHaveClass('bg-primary')
    await userEvent.click(buttons[0]!)
    expect(onJoin).toHaveBeenCalled()
    assertScreenContracts(container)
  })

  it('shows one skeleton status while reading, and the error or offline message with Thử lại and the way to join (ST-C-MY-CLASSES-LOADING, -ERROR, -OFFLINE)', async () => {
    const onRetry = vi.fn()
    const loading = await renderWithRouter(<MyClassesView {...base} status="loading" />)
    const busy = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(loading.container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'loading')
    expect(loading.container.querySelector('[data-part="band"]')).toHaveClass('bg-stage-class')
    assertScreenContracts(loading.container)
    loading.unmount()
    const failed = await renderWithRouter(<MyClassesView {...base} onRetry={onRetry} status="error" />)
    expect(await screen.findByText('Không tải được lớp')).toBeInTheDocument()
    expect(failed.container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'error')
    const failedBand = failed.container.querySelector('[data-part="band"]')
    expect(failedBand).toHaveClass('bg-stage-class')
    expect(failedBand).toContainElement(screen.getByRole('button', { name: 'Thử lại' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
    const joinButtons = screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })
    expect(joinButtons).toHaveLength(1)
    expect(joinButtons[0]).not.toHaveClass('bg-primary')
    expect(failedBand!.contains(joinButtons[0]!)).toBe(false)
    failed.unmount()
    const offline = await renderWithRouter(<MyClassesView {...base} status="offline" />)
    expect(await screen.findByText('Cần có mạng để xem lớp')).toBeInTheDocument()
    expect(offline.container.querySelector('[data-launch-state]')).toHaveAttribute('data-launch-state', 'error')
    expect(offline.container.querySelector('[data-part="band"]')).toHaveClass('bg-stage-class')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Vào lớp bằng mã' })).toHaveLength(1)
  })
})
