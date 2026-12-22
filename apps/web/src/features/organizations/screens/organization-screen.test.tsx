import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminOrgDetail } from '../data/org-admin'

import { OrganizationScreen } from './organization-screen'

type Read = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: AdminOrgDetail | null }
const state = vi.hoisted(() => ({ read: { status: 'loading' } as Read, reload: vi.fn(), online: true }))
const rpc = vi.hoisted(() => ({ setOrgStatus: vi.fn(), transferOrgOwner: vi.fn(), createOrganization: vi.fn(), renameOrganization: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('../hooks/use-organizations', () => ({ useOrganization: () => ({ state: state.read, reload: state.reload }) }))
vi.mock('../data/org-admin', () => rpc)

const ORG: AdminOrgDetail = {
  id: 'o1',
  name: 'Trung tâm Hàn ngữ Sao Mai',
  status: 'active',
  createdAt: '2026-10-01T00:00:00Z',
  members: [
    { userId: 'u1', displayName: 'Cô Lan', email: 'lan@example.com', role: 'owner', status: 'active', joinedAt: '2026-10-01T00:00:00Z', classCreate: true, libraryView: true },
    { userId: 'u2', displayName: null, email: 'minh@example.com', role: 'teacher', status: 'active', joinedAt: '2026-10-02T00:00:00Z', classCreate: true, libraryView: false },
  ],
  classes: [{ id: 'c1', name: 'Lớp Sơ cấp 2A', studentCount: 18, archivedAt: null, assignmentCount: 3, illustrationKey: null }],
  exams: [],
}

beforeEach(() => {
  vi.resetAllMocks()
  state.read = { status: 'ready', value: ORG }
  state.online = true
  rpc.setOrgStatus.mockResolvedValue(undefined)
  rpc.transferOrgOwner.mockResolvedValue(undefined)
  rpc.renameOrganization.mockResolvedValue(undefined)
})

describe('OrganizationScreen (SCR-A-ORG)', () => {
  it('shows the members with their role and rights, then classes and exams in tabs (ST-A-ORG-LOADED, -EMPTY, ACT-A-ORG-TAB)', async () => {
    const { container } = await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Trung tâm Hàn ngữ Sao Mai' })).toBeInTheDocument()
    assertScreenContracts(container)
    const members = screen.getByRole('list', { name: 'Thành viên' })
    expect(within(members).getByRole('link', { name: 'Cô Lan' })).toHaveAttribute('href', '/admin/users/u1')
    expect(within(members).getByText('Quyền: tạo lớp')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Lớp' }))
    expect(await screen.findByText('18 học viên · 3 bài giao')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Đề' }))
    expect(await screen.findByText('Chưa có đề.')).toBeInTheDocument()
  })

  it('suspends after asking, and reopens from the menu (ST-A-ORG-SUSPEND, -SUSPENDED, ACT-A-ORG-SUSPEND, -REOPEN)', async () => {
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý trung tâm' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Đình chỉ trung tâm' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Đình chỉ Trung tâm Hàn ngữ Sao Mai?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đình chỉ' }))
    await waitFor(() => expect(rpc.setOrgStatus).toHaveBeenCalledWith(expect.anything(), 'o1', 'suspended'))
    expect(state.reload).toHaveBeenCalled()
  })

  it('reads a suspended one: says so, no owner change, Mở lại in the menu', async () => {
    state.read = { status: 'ready', value: { ...ORG, status: 'suspended' } }
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    expect(await screen.findByText('Trung tâm đang bị đình chỉ: thành viên không tạo lớp mới được.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Quản lý trung tâm' }))
    expect(await screen.findByRole('menuitem', { name: 'Đổi hiệu trưởng' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Mở lại trung tâm' }))
    await waitFor(() => expect(rpc.setOrgStatus).toHaveBeenCalledWith(expect.anything(), 'o1', 'active'))
  })

  it('changes the owner by e-mail (ACT-A-ORG-TRANSFER, ST-A-ORG-OWNER-SUCCESS)', async () => {
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý trung tâm' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Đổi hiệu trưởng' }))
    const dialog = screen.getByRole('dialog', { name: 'Đổi hiệu trưởng' })
    expect(within(dialog).queryByLabelText('Tên trung tâm')).toBeNull()
    await userEvent.type(within(dialog).getByLabelText('E-mail của hiệu trưởng'), 'minh@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đổi' }))
    await waitFor(() => expect(rpc.transferOrgOwner).toHaveBeenCalledWith(expect.anything(), 'o1', 'minh@example.com'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('renames from the menu: the current name filled in, Lưu off until it changes (ACT-A-ORG-RENAME, ST-A-ORG-RENAME-OPEN, -VALIDATION)', async () => {
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý trung tâm' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Đổi tên' }))
    const dialog = screen.getByRole('dialog', { name: 'Đổi tên trung tâm' })
    assertScreenContracts(dialog)
    const field = within(dialog).getByLabelText('Tên trung tâm')
    expect(field).toHaveValue('Trung tâm Hàn ngữ Sao Mai')
    const save = within(dialog).getByRole('button', { name: 'Lưu' })
    expect(save).toBeDisabled()
    await userEvent.clear(field)
    await userEvent.type(field, '   ')
    expect(save).toBeDisabled()
    expect(within(dialog).getByText('Nhập tên trung tâm.')).toBeInTheDocument()
    await userEvent.type(field, 'x'.repeat(121))
    expect(save).toBeDisabled()
    expect(within(dialog).getByText('Tên trung tâm phải có từ 1 đến 120 ký tự.')).toBeInTheDocument()
    expect(rpc.renameOrganization).not.toHaveBeenCalled()
    await userEvent.clear(field)
    await userEvent.type(field, '  Trung tâm Sao Mai  ')
    await userEvent.click(save)
    await waitFor(() => expect(rpc.renameOrganization).toHaveBeenCalledWith(expect.anything(), 'o1', 'Trung tâm Sao Mai'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã đổi tên trung tâm.', type: 'success' }))
    expect(state.reload).toHaveBeenCalled()
  })

  it('keeps the dialog and says why when the server refuses (ST-A-ORG-RENAME-REFUSED)', async () => {
    rpc.renameOrganization.mockRejectedValue({ code: '42501' })
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý trung tâm' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Đổi tên' }))
    const dialog = screen.getByRole('dialog', { name: 'Đổi tên trung tâm' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Tên trung tâm'), ' 2')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Bạn không có quyền đổi tên trung tâm này.', type: 'error' })))
    expect(within(dialog).getByLabelText('Tên trung tâm')).toHaveValue('Trung tâm Hàn ngữ Sao Mai 2')
    rpc.renameOrganization.mockRejectedValue({ code: '22023' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Server không nhận tên này. Kiểm tra lại rồi thử lại.', type: 'error' })))
  })

  it('renames a suspended organization too (the admin may, ADM-ORG-01)', async () => {
    state.read = { status: 'ready', value: { ...ORG, status: 'suspended' } }
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý trung tâm' }))
    expect(await screen.findByRole('menuitem', { name: 'Đổi tên' })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('shows not found, an offline failure and the loading line (ST-A-ORG-NOT-FOUND, -OFFLINE, -LOADING)', async () => {
    state.read = { status: 'ready', value: null }
    const first = await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    expect(await screen.findByText('Không tìm thấy trung tâm này.')).toBeInTheDocument()
    first.unmount()
    state.read = { status: 'error' }
    state.online = false
    const second = await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    expect(await screen.findByText('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')).toBeInTheDocument()
    second.unmount()
    state.read = { status: 'loading' }
    await renderWithRouter(<OrganizationScreen orgId="o1" />, '/admin/organizations/o1')
    expect(await screen.findByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
  })
})
