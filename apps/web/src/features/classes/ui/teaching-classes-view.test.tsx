import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ClassNameDialog } from './class-name-dialog'
import { TeachingClassesView, type TeachingClassRow } from './teaching-classes-view'

const lan: TeachingClassRow = { id: 'c1', name: 'Lớp Sơ cấp 2A', mark: '2A', studentCount: 18, code: 'K7Q2 M9XA' }
const off: TeachingClassRow = { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', mark: 'LT', studentCount: 24, code: null }
const old: TeachingClassRow = { ...lan, id: 'c3', name: 'Lớp cũ 2025' }
const base = { onRetry: vi.fn(), onCreate: vi.fn(), dialog: null }

describe('TeachingClassesView (S46, SCR-C-TEACH-CLASSES)', () => {
  it('lists the classes with learners and code, a code turned off as a chip, the archived ones folded (ST-C-TEACH-CLASSES-LOADED, -ARCHIVED, ACT-C-TEACH-CLASSES-OPEN, -EXAMS)', async () => {
    const { container } = await renderWithRouter(<TeachingClassesView {...base} status="ready" classes={[lan, off]} archived={[old]} />)
    expect(await screen.findByRole('link', { name: /Lớp Sơ cấp 2A.*18 học viên\. Mã K7Q2 M9XA/s })).toHaveAttribute('href', '/teach/classes/c1')
    assertScreenContracts(container)
    expect(screen.getByRole('link', { name: /Luyện thi TOPIK II tối thứ Ba.*24 học viên.*Mã đang tắt/s })).toHaveAttribute('href', '/teach/classes/c2')
    expect(screen.queryByText('Lớp cũ 2025')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Lớp đã lưu trữ, 1/ }))
    expect(screen.getByRole('link', { name: /Lớp cũ 2025/ })).toHaveAttribute('href', '/teach/classes/c3')
    expect(screen.getByRole('link', { name: 'Lớp học' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Đề của tôi' })).toHaveAttribute('href', '/teach/exams')
  })

  it('opens Tạo lớp (ACT-C-TEACH-CLASSES-CREATE), says when there is no class (ST-C-TEACH-CLASSES-EMPTY), loading and error (-LOADING, -ERROR)', async () => {
    const onCreate = vi.fn()
    const a = await renderWithRouter(<TeachingClassesView {...base} onCreate={onCreate} status="ready" classes={[]} archived={[]} />)
    expect(await screen.findByText('Chưa có lớp nào')).toBeInTheDocument()
    expect(a.container.querySelector('[data-part="band"]')).toContainElement(screen.getByRole('button', { name: 'Tạo lớp' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tạo lớp' }))
    expect(onCreate).toHaveBeenCalled()
    a.unmount()
    const b = await renderWithRouter(<TeachingClassesView {...base} status="loading" classes={[]} archived={[]} />)
    expect(await screen.findByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
    b.unmount()
    const onRetry = vi.fn()
    await renderWithRouter(<TeachingClassesView {...base} onRetry={onRetry} status="error" classes={[]} archived={[]} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('filters active classes by search text (name or code) and code status, and resets from no-match', async () => {
    await renderWithRouter(<TeachingClassesView {...base} status="ready" classes={[lan, off]} archived={[]} />)
    const search = await screen.findByRole('textbox', { name: 'Tìm lớp đang dạy' })
    await userEvent.type(search, 'k7q2')
    expect(screen.getByRole('link', { name: /Lớp Sơ cấp 2A/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Luyện thi TOPIK II/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá ô tìm' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mã tắt' }))
    expect(screen.getByRole('link', { name: /Luyện thi TOPIK II/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Lớp Sơ cấp 2A/ })).toBeNull()
    await userEvent.type(search, 'so cap')
    expect(screen.getByText('Không có lớp nào khớp tìm kiếm.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(screen.getByRole('link', { name: /Lớp Sơ cấp 2A/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Luyện thi TOPIK II/ })).toBeInTheDocument()
  })
})

describe('ClassNameDialog (SCR-C-CLASS-NAME)', () => {
  it('names the class, shows the refusal on the field and locks while saving (ST-C-CLASS-NAME-OPEN, -VALIDATION, -SUBMITTING, ACT-C-CLASS-NAME-CONFIRM)', async () => {
    const onSubmit = vi.fn()
    const onNameChange = vi.fn()
    const view = renderWithIntl(<ClassNameDialog open onOpenChange={vi.fn()} mode="create" name="" onNameChange={onNameChange} illustration={{ value: null, onChange: vi.fn() }} error="Nhập tên lớp." pending={false} onSubmit={onSubmit} />)
    expect(screen.getByRole('heading', { name: 'Tạo lớp' })).toBeInTheDocument()
    assertScreenContracts(screen.getByRole('dialog'))
    const field = screen.getByRole('textbox', { name: 'Tên lớp' })
    expect(field).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(field, 'A')
    expect(onNameChange).toHaveBeenCalledWith('A')
    await userEvent.click(screen.getByRole('button', { name: 'Tạo lớp' }))
    expect(onSubmit).toHaveBeenCalled()
    view.unmount()
    renderWithIntl(<ClassNameDialog open onOpenChange={vi.fn()} mode="rename" name="Lớp 2A" onNameChange={vi.fn()} illustration={{ value: 4, onChange: vi.fn(), seed: 'c1' }} error={null} pending onSubmit={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Đổi tên lớp' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  })

  it('chooses the picture of the class in the same dialog (ACT-C-CLASS-NAME-PICTURE, ST-C-CLASS-NAME-PICTURE-OPEN)', async () => {
    const onChange = vi.fn()
    renderWithIntl(<ClassNameDialog open onOpenChange={vi.fn()} mode="create" name="Lớp 3" onNameChange={vi.fn()} illustration={{ value: null, onChange }} error={null} pending={false} onSubmit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /Hình minh hoạ/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Xe buýt' }))
    expect(onChange).toHaveBeenCalledWith(30)
  })
})
