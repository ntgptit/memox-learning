import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ManagedTemplate, TemplateFrame } from '../domain/exam-templates'

import { GroupTemplatesScreen } from './group-templates-screen'

const rpc = vi.hoisted(() => ({ listManagedFrames: vi.fn(), listManagedTemplates: vi.fn(), updateTemplateText: vi.fn(), saveTemplateAsNew: vi.fn(), saveSectionTemplates: vi.fn() }))
const admin = vi.hoisted(() => ({ isAdmin: true }))
const net = vi.hoisted(() => ({ online: true }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/features/auth', async (original) => ({ ...(await original<typeof import('@/features/auth')>()), usePermission: (permission: string) => permission === 'exams.templates.manage' && admin.isAdmin }))
vi.mock('../data/exam-templates', () => rpc)
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => net.online }))

const FRAME: TemplateFrame = { blueprintId: 'b1', edition: null, typeCode: 'topik', typeName: 'TOPIK', levelCode: 'topik-i', levelName: 'TOPIK I', delivery: 'pbt', skill: 'listening', questionCount: 6, durationSeconds: 2400, maxScore: 100, groupCount: 2, status: 'active', version: 1, sectionId: 's1' }
const template = (id: string, label: string, count: number, change: Partial<ManagedTemplate> = {}): ManagedTemplate => ({
  id, label, firstQuestion: 1, questionCount: count, instruction: `※ [${label}] 다음을 듣고`, hasPassage: false, hasPassageImage: false, hasTranscript: true, questionContent: 'text',
  optionKind: 'text', optionColumns: 2, promptMode: 'hidden', skill: 'listening', usedBy: 3, consistent: true, ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  admin.isAdmin = true
  net.online = true
  rpc.listManagedFrames.mockResolvedValue([FRAME])
  rpc.listManagedTemplates.mockResolvedValue([template('t1', '1～4', 4), template('t2', '5～6', 2, { usedBy: 0 })])
})

describe('GroupTemplatesScreen (SCR-A-GROUP-TEMPLATES)', () => {
  it('shows the ranges, one row per group, and the first group open (ST-A-GROUP-TEMPLATES-READY, ACT-A-GROUP-TEMPLATES-SELECT)', async () => {
    const { container } = renderWithIntl(<GroupTemplatesScreen />)
    expect(await screen.findByText('6/6 câu, các dải liền nhau')).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByRole('button', { name: /Nhóm 5～6.*Chưa đề nào dùng/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nhóm 1～4', level: 2 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Nhóm 5～6/ }))
    expect(screen.getByLabelText('Nhãn nhóm')).toHaveValue('5～6')
  })

  it('warns when the ranges do not add up (ST-A-GROUP-TEMPLATES-RANGES-OFF)', async () => {
    rpc.listManagedTemplates.mockResolvedValue([template('t1', '1～4', 4, { consistent: false })])
    renderWithIntl(<GroupTemplatesScreen />)
    expect(await screen.findByText('4/6 câu: các dải không còn liền nhau, chưa dùng được cho đề mới')).toBeInTheDocument()
  })

  it('saves the words in place and says how many unwritten groups followed (ACT-A-GROUP-TEMPLATES-SAVE-TEXT, ST-A-GROUP-TEMPLATES-SAVED)', async () => {
    rpc.updateTemplateText.mockResolvedValue(2)
    renderWithIntl(<GroupTemplatesScreen />)
    const label = await screen.findByLabelText('Nhãn nhóm')
    await userEvent.clear(label)
    await userEvent.type(label, 'Câu 1～4')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu chữ' }))
    await waitFor(() => expect(rpc.updateTemplateText).toHaveBeenCalledWith(client, 't1', 'Câu 1～4', '※ [1～4] 다음을 듣고'))
    await waitFor(() => expect(rpc.listManagedTemplates).toHaveBeenCalledTimes(2))
  })

  it('saves a changed structure only as a new template with a free name, after asking (ACT-A-GROUP-TEMPLATES-SAVE-NEW, ST-A-GROUP-TEMPLATES-NAME-TAKEN, -CONFIRM-NEW)', async () => {
    rpc.saveTemplateAsNew.mockResolvedValue('t3')
    renderWithIntl(<GroupTemplatesScreen />)
    const count = await screen.findByLabelText('Số câu')
    await userEvent.clear(count)
    await userEvent.type(count, '3')
    const name = screen.getByLabelText('Tên template mới')
    await userEvent.type(name, '5～6')
    expect(screen.getByText('Dùng tên khác các nhóm hiện có.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu thành template mới' })).toBeDisabled()
    await userEvent.clear(name)
    await userEvent.type(name, '1～3')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thành template mới' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Lưu thành template mới?' })
    expect(within(ask).getByText('Nhóm 1～4 được thay bằng 1～3 cho đề mới; các đề đã tạo giữ bản cũ.')).toBeInTheDocument()
    await userEvent.click(within(ask).getByRole('button', { name: 'Lưu template mới' }))
    await waitFor(() => expect(rpc.saveTemplateAsNew).toHaveBeenCalledWith(client, 't1', { label: '1～3', questionCount: 3, hasPassage: false, questionContent: 'text' }))
  })

  it('reports a failed read, no template, and a non-admin (ST-A-GROUP-TEMPLATES-ERROR, -EMPTY, -FORBIDDEN)', async () => {
    rpc.listManagedTemplates.mockResolvedValue([])
    const { unmount } = renderWithIntl(<GroupTemplatesScreen />)
    expect(await screen.findByText('Chưa có template nào.')).toBeInTheDocument()
    unmount()
    rpc.listManagedFrames.mockRejectedValue(new Error('down'))
    const second = renderWithIntl(<GroupTemplatesScreen />)
    const failed = await screen.findByRole('alert')
    expect(failed).toHaveAttribute('data-variant', 'destructive')
    expect(within(failed).getAllByText('Không tải được các template.')).toHaveLength(1)
    expect(failed).not.toHaveTextContent('Đang ngoại tuyến')
    second.unmount()
    admin.isAdmin = false
    renderWithIntl(<GroupTemplatesScreen />)
    expect(await screen.findByText('Chỉ quản trị viên được sửa template.')).toBeInTheDocument()
  })

  it('says a connection is needed, not an error, when the read fails offline; Thử lại reads again (ST-A-GROUP-TEMPLATES-OFFLINE)', async () => {
    net.online = false
    rpc.listManagedFrames.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([FRAME])
    renderWithIntl(<GroupTemplatesScreen />)
    const notice = await screen.findByRole('alert')
    expect(notice).toHaveAttribute('data-variant', 'default')
    expect(notice).toHaveTextContent('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')
    await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('6/6 câu, các dải liền nhau')).toBeInTheDocument()
  })

  it('edits the structure of the whole section: moves and adds groups, keeps the save until the counts add up, then sends the order (ACT-A-GROUP-TEMPLATES-STRUCTURE-OPEN, -SAVE, ST-A-GROUP-TEMPLATES-STRUCTURE-TOTAL)', async () => {
    rpc.saveSectionTemplates.mockResolvedValue(3)
    renderWithIntl(<GroupTemplatesScreen />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa cấu trúc' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa cấu trúc template' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('Câu 5–6')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đưa nhóm 2 lên' }))
    expect(within(dialog).getByLabelText('Nhãn nhóm 1')).toHaveValue('5～6')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm nhóm' }))
    await userEvent.type(within(dialog).getByLabelText('Nhãn nhóm 3'), '7～8')
    await userEvent.type(within(dialog).getByLabelText('Số câu nhóm 3'), '2')
    expect(within(dialog).getByText('Tổng 8/6 câu')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu cấu trúc' }))
    expect(within(dialog).getByText('Các nhóm cộng được 8/6 câu.')).toBeInTheDocument()
    expect(rpc.saveSectionTemplates).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ nhóm 3' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu cấu trúc' }))
    await waitFor(() =>
      expect(rpc.saveSectionTemplates).toHaveBeenCalledWith(client, 's1', [
        { id: 't2', label: '5～6', questionCount: 2, hasPassage: false, questionContent: 'text' },
        { id: 't1', label: '1～4', questionCount: 4, hasPassage: false, questionContent: 'text' },
      ]),
    )
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sửa cấu trúc template' })).toBeNull())
  })

  it('asks for a new label when a group an exam uses changes its count (Q26, ST-A-GROUP-TEMPLATES-STRUCTURE-RENAME)', async () => {
    renderWithIntl(<GroupTemplatesScreen />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa cấu trúc' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa cấu trúc template' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('3 đề đang dùng nhóm này.')).toBeInTheDocument()
    await userEvent.clear(within(dialog).getByLabelText('Số câu nhóm 1'))
    await userEvent.type(within(dialog).getByLabelText('Số câu nhóm 1'), '3')
    await userEvent.clear(within(dialog).getByLabelText('Số câu nhóm 2'))
    await userEvent.type(within(dialog).getByLabelText('Số câu nhóm 2'), '3')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu cấu trúc' }))
    expect(within(dialog).getByText('Nhóm đã có đề dùng: đổi số câu hoặc cờ thì cần nhãn mới.')).toBeInTheDocument()
    expect(rpc.saveSectionTemplates).not.toHaveBeenCalled()
  })

  it('asks before a save that removes a saved group, and sends nothing until confirmed (ST-A-GROUP-TEMPLATES-STRUCTURE-CONFIRM-REMOVE)', async () => {
    rpc.saveSectionTemplates.mockResolvedValue(1)
    renderWithIntl(<GroupTemplatesScreen />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa cấu trúc' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa cấu trúc template' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ nhóm 2' }))
    await userEvent.clear(within(dialog).getByLabelText('Số câu nhóm 1'))
    await userEvent.type(within(dialog).getByLabelText('Số câu nhóm 1'), '6')
    await userEvent.clear(within(dialog).getByLabelText('Nhãn nhóm 1'))
    await userEvent.type(within(dialog).getByLabelText('Nhãn nhóm 1'), '1～6')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu cấu trúc' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Bỏ nhóm khỏi template?' })
    expect(within(confirm).getByText(/Nhóm 5～6:/)).toBeInTheDocument()
    expect(rpc.saveSectionTemplates).not.toHaveBeenCalled()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Lưu và bỏ nhóm' }))
    await waitFor(() => expect(rpc.saveSectionTemplates).toHaveBeenCalledWith(client, 's1', [{ id: 't1', label: '1～6', questionCount: 6, hasPassage: false, questionContent: 'text' }]))
  })
})
