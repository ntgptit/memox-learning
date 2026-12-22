import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamFrame } from '../domain/exam-frame'

import { ExamFramesScreen } from './exam-frames-screen'

type Read = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: readonly ExamFrame[] }
const state = vi.hoisted(() => ({ read: { status: 'loading' } as Read, reload: vi.fn(), online: true, admin: true }))
const rpc = vi.hoisted(() => ({ saveFrame: vi.fn(), setFrameStatus: vi.fn(), deleteFrame: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('@/features/auth', () => ({ usePermission: (permission: string) => permission === 'exams.catalogue.manage' && state.admin }))
vi.mock('../hooks/use-exam-frames', () => ({ useExamFrames: () => ({ state: state.read, reload: state.reload }) }))
vi.mock('../hooks/use-exam-catalogue', () => ({
  useExamCatalogue: () => ({ state: { status: 'ready', value: { types: [], formats: [{ id: 'f1', name: 'TOPIK II (PBT)' }, { id: 'f9', name: 'TOPIK III (PBT)' }] } }, reload: vi.fn() }),
}))
vi.mock('../data/exam-frames-admin', () => rpc)

const frame = (id: string, change: Partial<ExamFrame>): ExamFrame => ({
  id,
  formatId: 'f1',
  formatCode: 'topik-ii',
  formatName: 'TOPIK II (PBT)',
  delivery: 'pbt',
  typeName: 'TOPIK',
  levelName: 'TOPIK II',
  version: 1,
  status: 'active',
  edition: '83–',
  effectiveFrom: null,
  regulationNote: '',
  skill: 'reading',
  questionCount: 4,
  durationSeconds: 600,
  maxScore: 8,
  firstNumber: 1,
  points: null,
  bands: [
    { level: 0, minTotal: 0 },
    { level: 3, minTotal: 4 },
  ],
  sectionId: `s-${id}`,
  groupCount: 2,
  consistent: true,
  examCount: 3,
  publishedCount: 1,
  ...change,
})

const FRAMES = [frame('b1', {}), frame('b2', { version: 2, status: 'draft', examCount: 0, publishedCount: 0 }), frame('b3', { version: 3, edition: '35–64', status: 'retired' })]

beforeEach(() => {
  vi.resetAllMocks()
  state.read = { status: 'ready', value: FRAMES }
  state.online = true
  state.admin = true
  rpc.saveFrame.mockResolvedValue('b9')
  rpc.setFrameStatus.mockResolvedValue(undefined)
  rpc.deleteFrame.mockResolvedValue(undefined)
})

describe('ExamFramesScreen (SCR-A-EXAM-FRAMES)', () => {
  it('lists the frames of each format with their numbers, bands, templates, use and status (ST-A-EXAM-FRAMES-LOADED)', () => {
    const { container } = renderWithIntl(<ExamFramesScreen />)
    assertScreenContracts(container)
    const list = screen.getByRole('list', { name: 'TOPIK II (PBT)' })
    expect(within(list).getByText('Đọc · 83– · phiên bản 1')).toBeInTheDocument()
    expect(within(list).getAllByText('4 câu · 10 phút · 8 điểm · từ câu 1')).toHaveLength(3)
    expect(within(list).getAllByText('Ngưỡng: cấp 3 từ 4')).toHaveLength(3)
    expect(within(list).getAllByText('2 nhóm template · 3 đề · 1 bản đã xuất bản')).toHaveLength(2)
    expect(within(list).getByText('Nháp')).toBeInTheDocument()
    expect(within(list).getByText('Ngừng dùng')).toBeInTheDocument()
  })

  it('shows an editor the same list without Add or row actions (ST-A-EXAM-FRAMES-READ-ONLY)', () => {
    state.admin = false
    renderWithIntl(<ExamFramesScreen />)
    expect(screen.getByText('Đọc · 83– · phiên bản 1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thêm khung|Thao tác/ })).toBeNull()
  })

  it('adds a frame: checks the sheet, then sends it with the format chosen (ACT-A-EXAM-FRAMES-ADD, -SAVE, ST-A-EXAM-FRAMES-VALIDATION, -SAVED)', async () => {
    renderWithIntl(<ExamFramesScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thêm khung' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm khung' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Số câu'), '2')
    await userEvent.type(within(dialog).getByLabelText('Thời gian (phút)'), '5')
    await userEvent.type(within(dialog).getByLabelText('Điểm tối đa'), '4')
    await userEvent.type(within(dialog).getByLabelText('Điểm từng câu'), '2 3')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    expect(within(dialog).getByText('Tổng điểm từng câu phải bằng điểm tối đa.')).toBeInTheDocument()
    expect(rpc.saveFrame).not.toHaveBeenCalled()
    await userEvent.clear(within(dialog).getByLabelText('Điểm từng câu'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm ngưỡng' }))
    await userEvent.type(within(dialog).getByLabelText('Cấp của ngưỡng 2'), '1')
    await userEvent.type(within(dialog).getByLabelText('Điểm của ngưỡng 2'), '2')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }))
    await waitFor(() =>
      expect(rpc.saveFrame).toHaveBeenCalledWith(client, null, {
        formatId: 'f1',
        skill: 'reading',
        edition: null,
        effectiveFrom: null,
        regulationNote: '',
        questionCount: 2,
        durationSeconds: 300,
        maxScore: 4,
        firstNumber: 1,
        points: null,
        bands: [
          { level: 0, minTotal: 0 },
          { level: 1, minTotal: 2 },
        ],
      }),
    )
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã lưu khung.' }))
    expect(state.reload).toHaveBeenCalled()
  })

  it('says editing an active frame makes a new draft version, and keeps the dialog when refused (ACT-A-EXAM-FRAMES-EDIT, ST-A-EXAM-FRAMES-VERSION-NOTE, -SAVE-FAILED)', async () => {
    rpc.saveFrame.mockRejectedValueOnce({ code: '23514' })
    renderWithIntl(<ExamFramesScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với khung Đọc · 83– · phiên bản 1' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Tạo phiên bản mới' }))
    const dialog = screen.getByRole('dialog', { name: 'Phiên bản mới của khung' })
    expect(within(dialog).getByText('Khung đang dùng không đổi. Lưu sẽ tạo bản nháp phiên bản mới; đề đã có giữ khung này.')).toBeInTheDocument()
    expect(within(dialog).queryByText('Hình thức')).toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Khung chưa đúng luật (thang điểm, điểm từng câu hoặc trạng thái).' })))
    expect(screen.getByRole('dialog', { name: 'Phiên bản mới của khung' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveFrame).toHaveBeenLastCalledWith(client, 'b1', expect.objectContaining({ formatId: null, questionCount: 4, durationSeconds: 600 })))
    expect(toast.add).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Đã tạo bản nháp phiên bản mới.' }))
  })

  it('activates a draft after naming the frame it replaces (ACT-A-EXAM-FRAMES-ACTIVATE, ST-A-EXAM-FRAME-STATUS-OPEN)', async () => {
    renderWithIntl(<ExamFramesScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với khung Đọc · 83– · phiên bản 2' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Kích hoạt' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Kích hoạt khung?' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('Đề mới sẽ dùng khung này. Khung TOPIK II (PBT) · Đọc · 83– · phiên bản 1 chuyển sang ngừng dùng; đề đã có giữ khung của mình.')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kích hoạt' }))
    await waitFor(() => expect(rpc.setFrameStatus).toHaveBeenCalledWith(client, 'b2', 'active'))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã kích hoạt khung.' }))
  })

  it('offers Xoá only on a draft no exam uses, asks first, and says why the server refused (ACT-A-EXAM-FRAMES-DELETE, ST-A-EXAM-FRAME-DELETE-REFUSED)', async () => {
    rpc.deleteFrame.mockRejectedValue({ code: '23514' })
    renderWithIntl(<ExamFramesScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với khung Đọc · 83– · phiên bản 1' }))
    expect(await screen.findByRole('menuitem', { name: 'Ngừng dùng' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Xoá' })).toBeNull()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: 'Thao tác với khung Đọc · 35–64 · phiên bản 3' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với khung Đọc · 83– · phiên bản 2' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá' }))
    const deleteDialog = screen.getByRole('alertdialog', { name: 'Xoá khung nháp?' })
    assertScreenContracts(deleteDialog)
    await userEvent.click(within(deleteDialog).getByRole('button', { name: 'Xoá khung' }))
    await waitFor(() => expect(rpc.deleteFrame).toHaveBeenCalledWith(client, 'b2'))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không xoá được: chỉ xoá bản nháp chưa có đề.' })))
    expect(state.reload).toHaveBeenCalled()
  })

  it('lets an editor open a frame to read its points per question, bands, date and note (ACT-A-EXAM-FRAMES-DETAIL, ST-A-EXAM-FRAMES-DETAIL)', async () => {
    state.admin = false
    state.read = { status: 'ready', value: [frame('b1', { points: [2, 2, 2, 2], effectiveFrom: '2027-03-01', regulationNote: 'Quy chế mới' })] }
    renderWithIntl(<ExamFramesScreen />)
    const toggle = screen.getByRole('button', { name: 'Xem chi tiết khung Đọc · 83– · phiên bản 1' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('2 · 2 · 2 · 2')).toBeInTheDocument()
    expect(screen.getByText('Cấp 0: từ 0 điểm · Cấp 3: từ 4 điểm')).toBeInTheDocument()
    expect(screen.getByText('2027-03-01')).toBeInTheDocument()
    expect(screen.getByText('Quy chế mới')).toBeInTheDocument()
  })

  it('filters the frames by format and by skill, and says when nothing matches (ACT-A-EXAM-FRAMES-FILTER, ST-A-EXAM-FRAMES-FILTERED-EMPTY)', async () => {
    state.read = { status: 'ready', value: [frame('b1', {}), frame('b4', { skill: 'listening', version: 1 }), frame('b5', { formatId: 'f9', formatName: 'TOPIK III (PBT)', version: 1 })] }
    renderWithIntl(<ExamFramesScreen />)
    expect(screen.getAllByRole('list')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Nghe' }))
    expect(screen.getByText('Nghe · 83– · phiên bản 1')).toBeInTheDocument()
    expect(screen.queryByText('Đọc · 83– · phiên bản 1')).toBeNull()
    await userEvent.click(screen.getByRole('combobox', { name: 'Hình thức' }))
    await userEvent.click(await screen.findByRole('option', { name: 'TOPIK III (PBT)' }))
    expect(screen.getByText('Không có khung nào khớp bộ lọc.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mọi kỹ năng' }))
    expect(screen.getByRole('list', { name: 'TOPIK III (PBT)' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'TOPIK II (PBT)' })).toBeNull()
  })

  it('says the read failed with a retry, and shows skeletons and an empty note (ST-A-EXAM-FRAMES-ERROR, -LOADING, -EMPTY)', async () => {
    state.read = { status: 'error' }
    const first = renderWithIntl(<ExamFramesScreen />)
    expect(screen.getByText('Không tải được khung đề.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(state.reload).toHaveBeenCalled()
    first.unmount()
    state.read = { status: 'loading' }
    const second = renderWithIntl(<ExamFramesScreen />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    second.unmount()
    state.read = { status: 'ready', value: [] }
    renderWithIntl(<ExamFramesScreen />)
    expect(screen.getByText('Chưa có khung đề nào.')).toBeInTheDocument()
  })
})
