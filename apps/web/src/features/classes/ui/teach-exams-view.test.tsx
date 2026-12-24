import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { MyExam } from '../data/my-content-rpc'

import { NewExamDialog, type NewExamDialogProps } from '@/features/exam-authoring'
import { TeachExamsView } from './teach-exams-view'

const exam: MyExam = { id: 'e1', code: 'de-luyen-tap-06', title: 'Đề luyện tập 06, phần Nghe', status: 'draft', archivedAt: null, formatName: 'TOPIK I', questionCount: 27, totalQuestions: 30 }

describe('TeachExamsView (S49, SCR-C-TEACH-EXAMS)', () => {
  it('lists the exams with their state and what is left to write, the archived ones folded (ST-C-TEACH-EXAMS-LOADED, -ARCHIVED, ACT-C-TEACH-EXAMS-OPEN)', async () => {
    const { container } = await renderWithRouter(<TeachExamsView status="ready" onRetry={vi.fn()} exams={[exam, { ...exam, id: 'e2', title: 'Đề cũ', status: 'published', archivedAt: '2026-11-01' }]} onCreate={vi.fn()} dialog={null} />)
    expect(await screen.findByRole('link', { name: /Đề luyện tập 06, phần Nghe.*TOPIK I, 27\/30 câu\. Còn 3 câu chưa soạn.*Nháp/s })).toHaveAttribute('href', '/teach/exams/e1')
    assertScreenContracts(container)
    await userEvent.click(screen.getByRole('button', { name: /Đề đã lưu trữ \(1\)/ }))
    expect(screen.getByRole('link', { name: /Đề cũ.*Đã xuất bản/s })).toHaveAttribute('href', '/teach/exams/e2')
    expect(screen.getByRole('link', { name: 'Đề của tôi' })).toHaveAttribute('aria-current', 'page')
  })

  it('says how many questions are still to write only when some are (ST-C-TEACH-EXAMS-INCOMPLETE)', async () => {
    await renderWithRouter(<TeachExamsView status="ready" onRetry={vi.fn()} exams={[exam, { ...exam, id: 'e3', title: 'Đề đủ câu', questionCount: 30 }]} onCreate={vi.fn()} dialog={null} />)
    expect(await screen.findByText(/Còn 3 câu chưa soạn/)).toBeInTheDocument()
    const full = screen.getByRole('link', { name: /Đề đủ câu/ })
    expect(full).toHaveTextContent('TOPIK I, 30/30 câu')
    expect(full.textContent).not.toMatch(/chưa soạn/)
  })

  it('opens the new exam from the dark block, also with no exam yet (ACT-C-TEACH-EXAMS-CREATE), and shows the empty and error states (ST-C-TEACH-EXAMS-EMPTY, -ERROR)', async () => {
    const onCreate = vi.fn()
    const onRetry = vi.fn()
    const first = await renderWithRouter(<TeachExamsView status="ready" onRetry={onRetry} exams={[]} onCreate={onCreate} dialog={null} />)
    expect(await screen.findByText('Chưa có đề nào')).toBeInTheDocument()
    expect(first.container.querySelector('[data-part="band"]')).toContainElement(screen.getByRole('button', { name: 'Tạo đề' }))
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Tạo đề' }))
    expect(onCreate).toHaveBeenCalled()
    first.unmount()
    await renderWithRouter(<TeachExamsView status="error" onRetry={onRetry} exams={[]} onCreate={onCreate} dialog={null} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('filters exams by title or code and by status, and resets from no-match', async () => {
    const published: MyExam = { ...exam, id: 'e4', code: 'topik-2-de-91', title: 'TOPIK II đề 91', status: 'published', questionCount: 30 }
    await renderWithRouter(<TeachExamsView status="ready" onRetry={vi.fn()} exams={[exam, published]} onCreate={vi.fn()} dialog={null} />)
    const search = await screen.findByRole('textbox', { name: 'Tìm đề của tôi' })
    await userEvent.type(search, 'topik-2-de-91')
    expect(screen.getByRole('link', { name: /TOPIK II đề 91/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Đề luyện tập 06/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá ô tìm' }))
    await userEvent.click(screen.getByRole('button', { name: 'Nháp' }))
    expect(screen.getByRole('link', { name: /Đề luyện tập 06/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /TOPIK II đề 91/ })).toBeNull()
    await userEvent.type(search, 'topik ii')
    expect(screen.getByText('Không có đề nào khớp.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(screen.getByRole('link', { name: /TOPIK II đề 91/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Đề luyện tập 06/ })).toBeInTheDocument()
  })
})

function dialogProps(overrides: Partial<NewExamDialogProps> = {}): NewExamDialogProps {
  return {
    open: true,
    onOpenChange: vi.fn(),
    status: 'ready',
    levels: [{ code: 'topik-i', name: 'TOPIK I' }, { code: 'topik-ii', name: 'TOPIK II' }],
    level: 'topik-i',
    onLevelChange: vi.fn(),
    skills: ['listening', 'reading'],
    skill: 'reading',
    onSkillChange: vi.fn(),
    editions: [],
    edition: null,
    onEditionChange: vi.fn(),
    frame: { questions: 40, minutes: 60, points: 100 },
    title: '',
    onTitleChange: vi.fn(),
    kind: null,
    onKindChange: vi.fn(),
    ready: false,
    pending: false,
    error: null,
    onCreate: vi.fn(),
    ...overrides,
  }
}

describe('NewExamDialog (SCR-C-NEW-EXAM)', () => {
  it('asks the title, the frame and the kind; Create stays off until ready (ST-C-NEW-EXAM-OPEN, ACT-C-NEW-EXAM-KIND)', async () => {
    const onKindChange = vi.fn()
    const onTitleChange = vi.fn()
    await renderWithRouter(<NewExamDialog {...dialogProps({ onKindChange, onTitleChange })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Soạn đề mới' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('40 câu · 60 phút · 100 điểm')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Tạo và soạn' })).toBeDisabled()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Tên đề' }), 'A')
    expect(onTitleChange).toHaveBeenCalledWith('A')
    await userEvent.click(within(dialog).getByRole('radio', { name: /Đề luyện tập/ }))
    expect(onKindChange).toHaveBeenCalledWith('practice')
  })

  it('creates, waiting while it runs (ACT-C-NEW-EXAM-CREATE, ST-C-NEW-EXAM-SUBMITTING), and says when no frame exists (ST-C-NEW-EXAM-EMPTY)', async () => {
    const onCreate = vi.fn()
    const first = await renderWithRouter(<NewExamDialog {...dialogProps({ ready: true, title: 'Đề 1', kind: 'test', onCreate })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo và soạn' }))
    expect(onCreate).toHaveBeenCalled()
    first.unmount()
    const second = await renderWithRouter(<NewExamDialog {...dialogProps({ ready: true, pending: true })} />)
    expect(await screen.findByRole('button', { name: 'Đang tạo…' })).toBeDisabled()
    second.unmount()
    await renderWithRouter(<NewExamDialog {...dialogProps({ levels: [] })} />)
    expect(await screen.findByText('Chưa có khung đề nào đang dùng.')).toBeInTheDocument()
  })

  it('says when the frames do not load (ST-C-TEACH-EXAMS-FRAMES-ERROR) and when creating fails, keeping the fields to try again (ST-C-TEACH-EXAMS-CREATE-FAILED)', async () => {
    const first = await renderWithRouter(<NewExamDialog {...dialogProps({ status: 'error' })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Soạn đề mới' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('Không tải được khung đề.')).toBeInTheDocument()
    expect(within(dialog).queryByRole('textbox', { name: 'Tên đề' })).toBeNull()
    first.unmount()
    const onCreate = vi.fn()
    await renderWithRouter(<NewExamDialog {...dialogProps({ ready: true, title: 'Đề 1', kind: 'test', onCreate, error: 'Không tạo được đề. Kiểm tra mạng rồi thử lại.' })} />)
    const again = await screen.findByRole('dialog', { name: 'Soạn đề mới' })
    expect(within(again).getByText('Không tạo được đề. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    expect(within(again).getByRole('textbox', { name: 'Tên đề' })).toHaveValue('Đề 1')
    await userEvent.click(within(again).getByRole('button', { name: 'Tạo và soạn' }))
    expect(onCreate).toHaveBeenCalled()
  })
})
