import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamCatalogue } from '../domain/exam-catalogue'

import { ExamFormatsScreen } from './exam-formats-screen'

type Read = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: ExamCatalogue }
const state = vi.hoisted(() => ({ read: { status: 'loading' } as Read, reload: vi.fn(), online: true, admin: true }))
const rpc = vi.hoisted(() => ({ saveExamType: vi.fn(), saveExamFormat: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('@/features/auth', () => ({ usePermission: (permission: string) => permission === 'exams.catalogue.manage' && state.admin }))
vi.mock('../hooks/use-exam-catalogue', () => ({ useExamCatalogue: () => ({ state: state.read, reload: state.reload }) }))
vi.mock('../data/exam-catalogue-admin', () => rpc)

const CATALOGUE: ExamCatalogue = {
  types: [
    { id: 't1', code: 'topik', name: 'TOPIK', sortOrder: 1, active: true, formatCount: 2 },
    { id: 't2', code: 'jlpt', name: 'JLPT', sortOrder: 2, active: false, formatCount: 0 },
  ],
  formats: [
    { id: 'f1', typeId: 't1', code: 'topik-ii', levelCode: 'ii', levelName: 'TOPIK II', delivery: 'pbt', name: 'TOPIK II (PBT)', active: true, frameCount: 4, examCount: 3 },
    { id: 'f2', typeId: 't1', code: 'topik-ii', levelCode: 'ii', levelName: 'TOPIK II', delivery: 'ibt', name: 'TOPIK II (IBT)', active: false, frameCount: 0, examCount: 0 },
  ],
}

beforeEach(() => {
  vi.resetAllMocks()
  state.read = { status: 'ready', value: CATALOGUE }
  state.online = true
  state.admin = true
  rpc.saveExamType.mockResolvedValue('t9')
  rpc.saveExamFormat.mockResolvedValue('f9')
})

describe('ExamFormatsScreen (SCR-A-EXAM-FORMATS)', () => {
  it('shows each exam type with its formats, their use and counts (ST-A-EXAM-FORMATS-LOADED)', () => {
    const { container } = renderWithIntl(<ExamFormatsScreen />)
    assertScreenContracts(container)
    expect(screen.getByRole('heading', { name: 'TOPIK' })).toBeInTheDocument()
    const formats = screen.getByRole('list', { name: 'TOPIK' })
    expect(within(formats).getByText('TOPIK II · Thi giấy · 4 khung · 3 đề')).toBeInTheDocument()
    expect(within(formats).getByText('Không tạo được đề mới')).toBeInTheDocument()
    expect(screen.getByText('Kỳ thi này chưa có hình thức nào.')).toBeInTheDocument()
  })

  it('shows an editor the same page without any write control (ST-A-EXAM-FORMATS-READ-ONLY)', () => {
    state.admin = false
    renderWithIntl(<ExamFormatsScreen />)
    expect(screen.getByRole('heading', { name: 'TOPIK' })).toBeInTheDocument()
    expect(screen.getByText('Biên tập viên chỉ xem trang này.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thêm|Sửa/ })).toBeNull()
  })

  it('adds an exam type: checks the code before sending, then saves and reads again (ACT-A-EXAM-FORMATS-ADD-TYPE, -SAVE, ST-A-EXAM-FORMATS-VALIDATION, -SAVED)', async () => {
    renderWithIntl(<ExamFormatsScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thêm kỳ thi' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm kỳ thi' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByLabelText('Thứ tự')).toHaveValue('3')
    await userEvent.type(within(dialog).getByLabelText('Mã kỳ thi'), 'HSK Mới')
    await userEvent.type(within(dialog).getByLabelText('Tên'), 'HSK')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    expect(within(dialog).getByText('Mã gồm chữ thường và số, nối bằng một dấu gạch ngang, tối đa 32 ký tự.')).toBeInTheDocument()
    expect(rpc.saveExamType).not.toHaveBeenCalled()
    await userEvent.clear(within(dialog).getByLabelText('Mã kỳ thi'))
    await userEvent.type(within(dialog).getByLabelText('Mã kỳ thi'), 'hsk-new')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    await waitFor(() => expect(rpc.saveExamType).toHaveBeenCalledWith(client, { id: null, code: 'hsk-new', name: 'HSK', sortOrder: 3, active: true }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã lưu.' }))
    expect(state.reload).toHaveBeenCalled()
  })

  it('edits a type with its code fixed and keeps the dialog when the server refuses (ACT-A-EXAM-FORMATS-EDIT-TYPE, ST-A-EXAM-FORMATS-SAVE-FAILED)', async () => {
    rpc.saveExamType.mockRejectedValue({ code: '23514' })
    renderWithIntl(<ExamFormatsScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Sửa kỳ thi JLPT' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa kỳ thi' })
    expect(within(dialog).getByText('Mã jlpt giữ nguyên. Ngừng dùng chỉ chặn tạo đề mới.')).toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Mã kỳ thi')).toBeNull()
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Đang dùng' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveExamType).toHaveBeenCalledWith(client, { id: 't2', code: 'jlpt', name: 'JLPT', sortOrder: 2, active: true }))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mã, kỳ thi, cấp và hình thức thi không đổi được.' }))
    expect(screen.getByRole('dialog', { name: 'Sửa kỳ thi' })).toBeInTheDocument()
  })

  it('adds a format to a type and shows the code it will get (ACT-A-EXAM-FORMATS-ADD-FORMAT)', async () => {
    rpc.saveExamFormat.mockRejectedValueOnce({ code: '23505' })
    renderWithIntl(<ExamFormatsScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hình thức cho TOPIK' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm hình thức' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Mã cấp'), 'iii')
    expect(within(dialog).getByText('Để trống nếu kỳ thi không chia cấp; tối đa 16 ký tự. Mã hình thức: topik-iii.')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    expect(within(dialog).getByText('Mã cấp và tên cấp phải cùng có hoặc cùng trống.')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByLabelText('Tên cấp'), 'TOPIK III')
    await userEvent.type(within(dialog).getByLabelText('Tên hình thức'), 'TOPIK III (PBT)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã có kỳ thi hoặc hình thức trùng mã.' })))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    await waitFor(() =>
      expect(rpc.saveExamFormat).toHaveBeenLastCalledWith(client, { id: null, typeId: 't1', levelCode: 'iii', levelName: 'TOPIK III', delivery: 'pbt', name: 'TOPIK III (PBT)', active: true }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('edits a format: type, level code and delivery stay, the rest is sent (ACT-A-EXAM-FORMATS-EDIT-FORMAT)', async () => {
    renderWithIntl(<ExamFormatsScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Sửa hình thức TOPIK II (IBT)' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa hình thức' })
    expect(within(dialog).getByText('Kỳ thi TOPIK, mã cấp ii, Thi máy, mã hình thức topik-ii: giữ nguyên. Ngừng dùng chỉ chặn tạo đề mới.')).toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Mã cấp')).toBeNull()
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Đang dùng' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() =>
      expect(rpc.saveExamFormat).toHaveBeenCalledWith(client, { id: 'f2', typeId: 't1', levelCode: 'ii', levelName: 'TOPIK II', delivery: 'ibt', name: 'TOPIK II (IBT)', active: true }),
    )
  })

  it('says the read failed, offline or not, with a retry (ST-A-EXAM-FORMATS-ERROR, -OFFLINE, ACT-A-EXAM-FORMATS-RETRY)', async () => {
    state.read = { status: 'error' }
    state.online = false
    renderWithIntl(<ExamFormatsScreen />)
    expect(screen.getByText('Không tải được kỳ thi và hình thức.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(state.reload).toHaveBeenCalled()
  })

  it('shows skeletons while loading and an empty note with no type (ST-A-EXAM-FORMATS-LOADING, -EMPTY)', () => {
    state.read = { status: 'loading' }
    const { unmount } = renderWithIntl(<ExamFormatsScreen />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    unmount()
    state.read = { status: 'ready', value: { types: [], formats: [] } }
    renderWithIntl(<ExamFormatsScreen />)
    expect(screen.getByText('Chưa có kỳ thi nào.')).toBeInTheDocument()
  })
})
