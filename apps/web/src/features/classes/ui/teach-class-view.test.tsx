import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { illustrationKeyOf } from '@/shared/lib/illustration-key'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AssignExamSheet, type AssignExamSheetProps } from './assign-exam-sheet'
import { InviteLinksSheet, type InviteLinksSheetProps } from './invite-links-sheet'
import { TeachClassView, type TeachAssignmentRow, type TeachMemberRow } from './teach-class-view'

const due = { kind: 'date', at: '2026-12-20T14:00:00Z' } as const
const open: TeachAssignmentRow = { id: 'a1', title: 'Đề luyện tập 05, phần Đọc', kind: 'open', due, done: 12, pending: 1, left: 5 }
const later: TeachAssignmentRow = { id: 'a2', title: 'Đề luyện tập 06, phần Nghe', kind: 'scheduled', due: { kind: 'opens', at: '2026-12-14T01:00:00Z' }, done: 0, pending: 0, left: 18 }
const gone: TeachAssignmentRow = { ...open, id: 'a3', title: 'Đề cũ', kind: 'revoked' }
const member = (name: string, index: number): TeachMemberRow => ({ userId: `u${index}`, name, initials: name.slice(0, 1), joinedOn: '02/11' })
const names = ['Hà Linh', 'Tuấn', 'Ngọc', 'Quang', 'Maya', 'Bình']

const props = (patch: Partial<Parameters<typeof TeachClassView>[0]> = {}): Parameters<typeof TeachClassView>[0] => ({
  classId: 'c1',
  status: 'ready',
  onRetry: vi.fn(),
  name: 'Lớp Sơ cấp 2A',
  mark: '2A',
  illustration: { key: 7, seed: 'c1' },
  studentCount: 18,
  code: 'K7Q2 M9XA',
  codeEnabled: true,
  archived: false,
  canManage: true,
  copied: false,
  onCopy: vi.fn(),
  assignments: { status: 'ready', rows: [open, later, gone], onRetry: vi.fn() },
  members: { status: 'ready', rows: names.map(member), onRetry: vi.fn() },
  showList: false,
  onShowListChange: vi.fn(),
  onAssign: vi.fn(),
  onInvite: vi.fn(),
  onRename: vi.fn(),
  onToggleCode: vi.fn(),
  onUnarchive: vi.fn(),
  confirm: { value: null, onChange: vi.fn(), onConfirm: vi.fn(), pending: false },
  sheets: null,
  ...patch,
})

describe('TeachClassView (S47, SCR-C-TEACH-CLASS)', () => {
  it('draws the class picture at the head of the page, the chosen key or the picture of the class id (ADR 0008 point 2, 0009)', async () => {
    const { container, unmount } = await renderWithRouter(<TeachClassView {...props()} />)
    assertScreenContracts(container)
    expect(container.querySelector('[data-part="band/cbanner/cmono"] [data-slot="cover-illustration"]')).toHaveAttribute('data-key', '7')
    unmount()
    const fallback = await renderWithRouter(<TeachClassView {...props({ illustration: { key: null, seed: 'c1' } })} />)
    expect(fallback.container.querySelector('[data-part="band/cbanner/cmono"] [data-slot="cover-illustration"]')).toHaveAttribute('data-key', String(illustrationKeyOf('c1')))
  })

  it('shows the code in two groups, the assignments with results and the learners by display name (ST-C-TEACH-CLASS-LOADED, ACT-C-TEACH-CLASS-OPEN-ASSIGNMENT)', async () => {
    const onCopy = vi.fn()
    const onAssign = vi.fn()
    await renderWithRouter(<TeachClassView {...props({ onCopy, onAssign })} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Lớp Sơ cấp 2A' })).toBeInTheDocument()
    expect(screen.getByLabelText('Mã lớp K7Q2 M9XA')).toHaveTextContent('K7Q2 M9XA')
    await userEvent.click(screen.getByRole('button', { name: 'Sao chép mã lớp' }))
    expect(onCopy).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: /Đề luyện tập 05, phần Đọc.*12 đã làm, 1 chờ duyệt, 5 chưa làm.*Kết quả/s })).toHaveAttribute('href', '/teach/classes/c1/assignments/a1')
    expect(screen.getByRole('link', { name: /Đề luyện tập 06.*Chưa mở/s })).toBeInTheDocument()
    expect(screen.queryByText('Đề cũ')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Giao đề' }))
    expect(onAssign).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Học viên (6)' })).toBeInTheDocument()
    expect(screen.queryByText('Bình')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Xem cả 6 học viên/ }))
    expect(screen.getByText('Bình')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/@/)
  })

  it('puts Link mời in the code card (S47) and managing the class in the ⋯ menu; rotate asks first (ACT-C-TEACH-CLASS-INVITE, -ROTATE, -RENAME, ST-C-TEACH-CLASS-ROTATE)', async () => {
    const onInvite = vi.fn()
    const onChange = vi.fn()
    const view = await renderWithRouter(<TeachClassView {...props({ onInvite, confirm: { value: null, onChange, onConfirm: vi.fn(), pending: false } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Link mời' }))
    expect(onInvite).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Quản lý lớp' }))
    for (const name of ['Đổi mã lớp', 'Đổi tên lớp', 'Lưu trữ lớp']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link mời' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mã lớp' }))
    expect(onChange).toHaveBeenCalledWith({ kind: 'rotate' })
    view.unmount()
    await renderWithRouter(<TeachClassView {...props({ archived: true })} />)
    expect(await screen.findByRole('switch', { name: 'Mã đang bật' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link mời' })).toBeNull()
  })

  it('turns the code and the class list on and off with switches, not the ⋯ menu (ACT-C-TEACH-CLASS-CODE-TOGGLE, ACT-C-TEACH-CLASS-SHOW-LIST)', async () => {
    const onToggleCode = vi.fn()
    const onShowListChange = vi.fn()
    const a = await renderWithRouter(<TeachClassView {...props({ onToggleCode, onShowListChange })} />)
    const code = await screen.findByRole('switch', { name: 'Mã đang bật' })
    expect(code).toBeChecked()
    await userEvent.click(code)
    expect(onToggleCode).toHaveBeenCalledTimes(1)
    const list = screen.getByRole('switch', { name: 'Học viên thấy danh sách lớp' })
    expect(list).not.toBeChecked()
    await userEvent.click(list)
    expect(onShowListChange).toHaveBeenCalledWith(true)
    a.unmount()
    await renderWithRouter(<TeachClassView {...props({ codeEnabled: false, archived: true })} />)
    expect(await screen.findByRole('switch', { name: 'Mã đang bật' })).not.toBeChecked()
    expect(screen.getByRole('switch', { name: 'Mã đang bật' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('switch', { name: 'Học viên thấy danh sách lớp' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('asks before removing a learner and confirms it (ACT-C-TEACH-CLASS-REMOVE, ST-C-TEACH-CLASS-REMOVE)', async () => {
    const onConfirm = vi.fn()
    await renderWithRouter(<TeachClassView {...props({ confirm: { value: { kind: 'remove', userId: 'u1', name: 'Tuấn' }, onChange: vi.fn(), onConfirm, pending: false } })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá Tuấn khỏi lớp?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá khỏi lớp' }))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('is read-only when archived: no Giao đề, unarchive in the menu (ST-C-TEACH-CLASS-ARCHIVED); says not found and errors (-NOT-FOUND, -ERROR)', async () => {
    const a = await renderWithRouter(<TeachClassView {...props({ archived: true })} />)
    expect(await screen.findByText('Đã lưu trữ')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Giao đề' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Quản lý lớp' }))
    expect(screen.getByRole('button', { name: 'Bỏ lưu trữ' })).toBeInTheDocument()
    a.unmount()
    const b = await renderWithRouter(<TeachClassView {...props({ status: 'notFound' })} />)
    expect(await screen.findByText('Không mở được lớp này')).toBeInTheDocument()
    b.unmount()
    await renderWithRouter(<TeachClassView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được lớp')).toBeInTheDocument()
  })

  it('shows assignment completion count, filters assignments by search/status, and searches learners across the full roster', async () => {
    await renderWithRouter(<TeachClassView {...props()} />)
    expect(await screen.findByText('12/17 đã nộp')).toBeInTheDocument()
    const assignmentSearch = screen.getByRole('textbox', { name: 'Tìm bài giao' })
    await userEvent.type(assignmentSearch, 'nghe')
    expect(screen.getByRole('link', { name: /Đề luyện tập 06/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Đề luyện tập 05/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Chờ duyệt' }))
    expect(screen.getByText('Không có bài giao nào khớp.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(screen.getByRole('link', { name: /Đề luyện tập 05/ })).toBeInTheDocument()

    const memberSearch = screen.getByRole('textbox', { name: 'Tìm học viên trong lớp' })
    await userEvent.type(memberSearch, 'binh')
    expect(screen.getByText('Bình')).toBeInTheDocument()
    expect(screen.queryByText('Hà Linh')).toBeNull()
    await userEvent.clear(memberSearch)
    await userEvent.type(memberSearch, 'khong-co')
    expect(screen.getByText('Không có học viên nào khớp.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(screen.getByText('Hà Linh')).toBeInTheDocument()
  })
})

const inviteProps = (patch: Partial<InviteLinksSheetProps> = {}): InviteLinksSheetProps => ({
  open: true,
  onOpenChange: vi.fn(),
  status: 'ready',
  onRetry: vi.fn(),
  links: [{ id: 'l1', expiresAt: '2026-12-16T00:00:00Z', maxUses: 30, usedCount: 4 }],
  created: { id: 'l1', address: 'memox.app/join/abc', copy: vi.fn() },
  copiedId: null,
  days: '7',
  dayChoices: ['1', '7', '30'],
  onDaysChange: vi.fn(),
  limit: 'none',
  limitChoices: ['none', '10', '30'],
  onLimitChange: vi.fn(),
  busy: false,
  onCreate: vi.fn(),
  onRevoke: vi.fn(),
  ...patch,
})

describe('InviteLinksSheet (SCR-C-INVITE-LINKS)', () => {
  it('lists the live links, copies the one just made, revokes, and makes a new one', async () => {
    const props = inviteProps()
    renderWithIntl(<InviteLinksSheet {...props} />)
    assertScreenContracts(screen.getByRole('dialog'))
    expect(screen.getByRole('heading', { name: 'Link mời' })).toBeInTheDocument()
    expect(screen.getByText('memox.app/join/abc')).toBeInTheDocument()
    expect(screen.getByText(/4\/30 người/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sao chép link' }))
    expect(props.created?.copy).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Thu hồi link' }))
    expect(props.onRevoke).toHaveBeenCalledWith('l1')
    await userEvent.click(screen.getByRole('button', { name: '30 ngày' }))
    expect(props.onDaysChange).toHaveBeenCalledWith('30')
    await userEvent.click(screen.getByRole('button', { name: 'Tạo và sao chép link' }))
    expect(props.onCreate).toHaveBeenCalled()
  })
})

const assignProps = (patch: Partial<AssignExamSheetProps> = {}): AssignExamSheetProps => ({
  open: true,
  onOpenChange: vi.fn(),
  step: 1,
  onStepChange: vi.fn(),
  exams: { status: 'ready', list: [{ versionId: 'v1', title: 'TOPIK I đề 91', formatName: 'TOPIK I', questionCount: 70, minutes: 100, mode: 'mock' }], onRetry: vi.fn() },
  versionId: null,
  onVersionChange: vi.fn(),
  form: { mode: 'practice', opensAt: null, dueDay: null, dueTime: '21:00', maxAttempts: null },
  onFormChange: vi.fn(),
  days: ['2026-12-10', '2026-12-11'],
  times: ['12:00', '21:00'],
  attemptChoices: [1, 2],
  members: [{ userId: 'u1', name: 'Tuấn' }],
  targets: null,
  onTargetsChange: vi.fn(),
  error: null,
  pending: false,
  onGive: vi.fn(),
  ...patch,
})

describe('AssignExamSheet (SCR-C-ASSIGN-EXAM)', () => {
  it('picks an exam on step 1, then sets the due date and gives it to the class on step 2', async () => {
    const first = assignProps()
    const view = renderWithIntl(<AssignExamSheet {...first} />)
    assertScreenContracts(screen.getByRole('dialog'))
    expect(screen.getByRole('button', { name: 'Tiếp' })).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: /TOPIK I đề 91/ }))
    expect(first.onVersionChange).toHaveBeenCalledWith('v1')
    view.unmount()
    const second = assignProps({ step: 2, versionId: 'v1', error: 'Hạn nộp đã qua. Chọn một thời điểm sau bây giờ.' })
    renderWithIntl(<AssignExamSheet {...second} />)
    expect(screen.getByText('Hạn nộp đã qua. Chọn một thời điểm sau bây giờ.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Một số học viên' }))
    expect(second.onTargetsChange).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Giao cho 1 học viên' }))
    expect(second.onGive).toHaveBeenCalled()
  })
})
