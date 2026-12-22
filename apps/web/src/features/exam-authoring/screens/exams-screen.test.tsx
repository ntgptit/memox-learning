import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamSummary } from '../data/exam-builder-admin'
import type { TemplateFrame } from '../domain/exam-templates'

import { ExamsScreen } from './exams-screen'

const rpc = vi.hoisted(() => ({
  listExamsPage: vi.fn(),
  softDeleteExams: vi.fn(),
  restoreExams: vi.fn(),
  createExam: vi.fn(),
  applyGroupTemplates: vi.fn(),
  listTemplateFrames: vi.fn(),
  listGroupTemplates: vi.fn(),
}))
const admin = vi.hoisted(() => ({ isAdmin: true }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/features/auth', async (original) => ({ ...(await original<typeof import('@/features/auth')>()), usePermission: (permission: string) => permission === 'exams.delete' && admin.isAdmin }))
vi.mock('../data/exam-list-admin', () => ({ listExamsPage: rpc.listExamsPage }))
vi.mock('../data/exam-trash-admin', () => ({ softDeleteExams: rpc.softDeleteExams, restoreExams: rpc.restoreExams }))
vi.mock('../data/exam-authoring', async (original) => ({ ...(await original<typeof import('../data/exam-authoring')>()), createExam: rpc.createExam, applyGroupTemplates: rpc.applyGroupTemplates }))
vi.mock('../data/exam-templates', async (original) => ({ ...(await original<typeof import('../data/exam-templates')>()), listTemplateFrames: rpc.listTemplateFrames, listGroupTemplates: rpc.listGroupTemplates }))

const exam = (id: string, change: Partial<ExamSummary> = {}): ExamSummary => ({
  id,
  code: `de-${id}`,
  title: `Đề ${id}`,
  status: 'draft',
  kind: 'practice',
  formatName: 'TOPIK I',
  blueprintId: 'b1',
  blueprintVersion: 1,
  groupCount: 3,
  liveVersion: null,
  versionCount: 0,
  updatedAt: '2026-12-08T03:00:00Z',
  deletedAt: null,
  ...change,
})

const FRAME: TemplateFrame = { blueprintId: 'b1', edition: null, typeCode: 'topik', typeName: 'TOPIK', levelCode: 'topik-i', levelName: 'TOPIK I', delivery: 'pbt', skill: 'reading', questionCount: 40, durationSeconds: 3600, maxScore: 100, groupCount: 12 }

beforeEach(() => {
  vi.resetAllMocks()
  admin.isAdmin = true
  rpc.listTemplateFrames.mockResolvedValue([FRAME])
  rpc.listGroupTemplates.mockResolvedValue([])
})

describe('ExamsScreen (SCR-A-EXAMS)', () => {
  it('lists the exams with their state and kind, each title opening its page (ST-A-EXAMS-LOADED, ACT-A-EXAMS-OPEN)', async () => {
    rpc.listExamsPage.mockResolvedValue({ rows: [exam('a'), exam('b', { liveVersion: 2, status: 'published', kind: 'test' }), exam('c', { liveVersion: 1, versionCount: 1 })], total: 3 })
    const { container } = await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams')
    const table = await screen.findByRole('table', { name: 'Đề thi' })
    assertScreenContracts(container)
    expect(within(table).getByRole('link', { name: 'Đề a' })).toHaveAttribute('href', '/admin/exams/a')
    expect(within(table).getByText('Bản nháp')).toBeInTheDocument()
    expect(within(table).getByText('Đang phát hành bản 2')).toBeInTheDocument()
    expect(within(table).getByText('Đang phát hành bản 1 · soạn bản 2')).toBeInTheDocument()
    expect(within(table).getByText('Đề thi')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Đề thi' })).getAllByRole('link')).toHaveLength(3)
  })

  it('says when there is no exam, and when nothing matches (ST-A-EXAMS-EMPTY)', async () => {
    rpc.listExamsPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams')
    expect(await screen.findByText('Chưa có đề nào.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm theo tên hoặc mã đề' }), 'xyz{Enter}')
    expect(await screen.findByText('Không có đề nào khớp.')).toBeInTheDocument()
  })

  it('reports a failed read with a retry (ST-A-EXAMS-ERROR)', async () => {
    rpc.listExamsPage.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [exam('a')], total: 1 })
    await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams')
    expect(await screen.findByText('Không tải được danh sách.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('table', { name: 'Đề thi' })).toBeInTheDocument()
  })

  it('shows the facts of a row (ACT-A-EXAMS-VIEW)', async () => {
    rpc.listExamsPage.mockResolvedValue({ rows: [exam('a', { versionCount: 4 })], total: 1 })
    await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams')
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với Đề a' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xem chi tiết' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đề a' })
    expect(within(dialog).getByText('Số phiên bản')).toBeInTheDocument()
    expect(within(dialog).getByText('4')).toBeInTheDocument()
  })

  it('deletes the ticked exams after asking, and reloads (ACT-A-EXAMS-BULK-DELETE, -DELETE-CONFIRM); a live exam cannot be ticked', async () => {
    rpc.listExamsPage.mockResolvedValue({ rows: [exam('a'), exam('b'), exam('live', { liveVersion: 1, status: 'published' })], total: 3 })
    rpc.softDeleteExams.mockResolvedValue(2)
    await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams')
    const table = await screen.findByRole('table', { name: 'Đề thi' })
    expect(within(table).getByRole('checkbox', { name: 'Chọn Đề live' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Chọn mọi dòng trên trang' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xoá đề đã chọn' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Xoá 2 đề?' })
    assertScreenContracts(ask)
    await userEvent.click(within(ask).getByRole('button', { name: 'Xoá 2 đề' }))
    await waitFor(() => expect(rpc.softDeleteExams).toHaveBeenCalledWith(client, ['a', 'b']))
    await waitFor(() => expect(rpc.listExamsPage).toHaveBeenCalledTimes(2))
  })

  it('restores the ticked exams of the Deleted view (ACT-A-EXAMS-BULK-RESTORE, -RESTORE-CONFIRM)', async () => {
    rpc.listExamsPage.mockResolvedValue({ rows: [exam('gone', { deletedAt: '2026-12-03T02:00:00Z' })], total: 1 })
    rpc.restoreExams.mockResolvedValue(1)
    await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams?state=deleted')
    const table = await screen.findByRole('table', { name: 'Đề thi' })
    await userEvent.click(within(table).getByRole('checkbox', { name: 'Chọn Đề gone' }))
    await userEvent.click(screen.getByRole('button', { name: 'Khôi phục đề đã chọn' }))
    const restoreDialog = await screen.findByRole('alertdialog')
    assertScreenContracts(restoreDialog)
    await userEvent.click(within(restoreDialog).getByRole('button', { name: 'Khôi phục 1 đề' }))
    await waitFor(() => expect(rpc.restoreExams).toHaveBeenCalledWith(client, ['gone']))
  })

  it('gives an editor no boxes and no delete (admin only)', async () => {
    admin.isAdmin = false
    rpc.listExamsPage.mockResolvedValue({ rows: [exam('a')], total: 1 })
    await renderWithRouter(<ExamsScreen onCreated={vi.fn()} />, '/admin/exams')
    const table = await screen.findByRole('table', { name: 'Đề thi' })
    expect(within(table).queryByRole('checkbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với Đề a' }))
    expect(screen.queryByRole('menuitem', { name: 'Xoá' })).toBeNull()
  })
})

describe('NewExamFlow (SCR-A-NEW-EXAM)', () => {
  const open = async (onCreated = vi.fn()) => {
    rpc.listExamsPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<ExamsScreen onCreated={onCreated} />, '/admin/exams')
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo đề' }))
    const dialog = await screen.findByRole('dialog', { name: 'Soạn đề mới' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Tên đề'), 'Đề đọc 1')
    await userEvent.click(within(dialog).getByRole('radio', { name: /Đề luyện tập/ }))
    return { dialog, onCreated }
  }

  it('checks the code, then creates the draft with its groups and opens it to write (ACT-A-NEW-EXAM-FLOW-CREATE-WRITE, ST-A-NEW-EXAM-VALIDATION)', async () => {
    rpc.createExam.mockResolvedValue('new-id')
    rpc.applyGroupTemplates.mockResolvedValue(12)
    const { dialog, onCreated } = await open()
    await userEvent.type(within(dialog).getByLabelText('Mã đề'), 'Đề 1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo đề và soạn nhóm' }))
    expect(within(dialog).getByText('Chỉ dùng chữ thường, số và dấu gạch ngang (tối đa 40 ký tự).')).toBeInTheDocument()
    expect(rpc.createExam).not.toHaveBeenCalled()
    await userEvent.clear(within(dialog).getByLabelText('Mã đề'))
    await userEvent.type(within(dialog).getByLabelText('Mã đề'), 'de-doc-1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo đề và soạn nhóm' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new-id', true))
    expect(rpc.createExam).toHaveBeenCalledWith(client, expect.objectContaining({ title: 'Đề đọc 1', code: 'de-doc-1', personal: false, kind: 'practice', blueprintId: 'b1' }))
    expect(rpc.applyGroupTemplates).toHaveBeenCalledWith(client, 'new-id')
  })

  it('creates an empty exam that opens without a group to write (ACT-A-NEW-EXAM-FLOW-CREATE-EMPTY)', async () => {
    rpc.createExam.mockResolvedValue('new-id')
    rpc.applyGroupTemplates.mockResolvedValue(0)
    const { dialog, onCreated } = await open()
    await userEvent.type(within(dialog).getByLabelText('Mã đề'), 'de-doc-1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo đề trống' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new-id', false))
  })

  it('still opens the exam once when its groups fail, and never creates it twice (defect 2026-11-30-new-exam-partial-create-reported-as-failed)', async () => {
    rpc.createExam.mockResolvedValue('new-id')
    rpc.applyGroupTemplates.mockRejectedValue(new Error('down'))
    const { dialog, onCreated } = await open()
    await userEvent.type(within(dialog).getByLabelText('Mã đề'), 'de-doc-1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo đề và soạn nhóm' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new-id', false))
    expect(rpc.createExam).toHaveBeenCalledTimes(1)
  })

  it('words a code already taken on the code field (ST-A-NEW-EXAM-VALIDATION)', async () => {
    rpc.createExam.mockRejectedValue({ code: '23505', message: 'duplicate' })
    const { dialog, onCreated } = await open()
    await userEvent.type(within(dialog).getByLabelText('Mã đề'), 'de-doc-1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo đề và soạn nhóm' }))
    expect(await within(dialog).findByText('Mã đề này đã có. Chọn mã khác.')).toBeInTheDocument()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('asks before closing once something was typed (ACT-A-NEW-EXAM-FLOW-CANCEL)', async () => {
    const { dialog } = await open()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Bỏ đề đang tạo?' })
    await userEvent.click(within(ask).getByRole('button', { name: 'Bỏ, không tạo' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Soạn đề mới' })).toBeNull())
  })
})
