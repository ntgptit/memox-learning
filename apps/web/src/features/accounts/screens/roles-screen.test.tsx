import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearRemoteReadCache } from '@/shared/hooks/remote-read-cache'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { permissionsOf } from '../../../../tests/system-role-permissions'
import type { AdminRole, RoleHolder } from '../data/role-admin'
import type { AdminUserRow } from '../data/user-admin'

import { RolesScreen } from './roles-screen'

const state = vi.hoisted(() => ({ mine: [] as string[] }))
const rpc = vi.hoisted(() => ({ listRoles: vi.fn(), listRoleHoldersPage: vi.fn(), grantRole: vi.fn(), searchUsers: vi.fn(), revokeRole: vi.fn(), deleteRole: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/role-admin', () => ({ listRoles: rpc.listRoles, listRoleHoldersPage: rpc.listRoleHoldersPage, deleteRole: rpc.deleteRole }))
vi.mock('../data/user-admin', () => ({ revokeRole: rpc.revokeRole, grantRole: rpc.grantRole, searchUsers: rpc.searchUsers }))
vi.mock('@/features/auth', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/features/auth')>()), usePermission: (permission: string) => state.mine.includes(permission),
  useMyPermissions: () => ({ status: 'ready', permissions: state.mine, fresh: true }),
}))

const ROLES: AdminRole[] = [
  { code: 'super_admin', permissions: permissionsOf('super_admin', 'admin'), name: 'Super admin', description: '', isSystem: true, holderCount: 1 },
  { code: 'admin', permissions: permissionsOf('admin'), name: 'Admin', description: '', isSystem: true, holderCount: 2 },
  { code: 'editor', permissions: permissionsOf('editor'), name: 'Editor', description: '', isSystem: true, holderCount: 4 },
  { code: 'teacher', permissions: permissionsOf('teacher'), name: 'Teacher', description: '', isSystem: true, holderCount: 12 },
  { code: 'custom_9f8e7d6c', permissions: ['premium.grant', 'users.view'], name: 'Money', description: '', isSystem: false, holderCount: 1 },
  { code: 'custom_1a2b3c4d', permissions: ['taxonomy.manage'], name: 'Tag editors', description: 'Tags and sources', isSystem: false, holderCount: 2 },
]
const account = (id: string, displayName: string | null, roles: string[] = []): AdminUserRow => ({ id, email: `${id}@example.com`, displayName, nativeLanguageId: null, learningGoal: null, createdAt: '', lastSignInAt: null, status: 'active', roles, isSuperAdmin: false })
const holder = (id: string, change: Partial<RoleHolder> = {}): RoleHolder => ({ id, email: `${id}@example.com`, displayName: `Người ${id}`, grantedAt: '2026-11-20T03:00:00Z', ...change })

beforeEach(() => {
  vi.resetAllMocks()
  state.mine = permissionsOf('admin')
  rpc.listRoles.mockResolvedValue(ROLES)
  rpc.listRoleHoldersPage.mockResolvedValue({ rows: [holder('a'), holder('b', { displayName: null })], total: 2 })
  rpc.grantRole.mockResolvedValue(undefined)
  rpc.searchUsers.mockResolvedValue([account('an', 'An Nguyễn'), account('binh', 'Bình Trần', ['editor'])])
  rpc.revokeRole.mockResolvedValue(undefined)
  rpc.deleteRole.mockResolvedValue(2)
})

describe('RolesScreen (SCR-A-ROLES)', () => {
  it('shows the roles with their holders, what the chosen role may do, and its holders (ST-A-ROLES-LOADED, ACT-A-ROLES-OPEN)', async () => {
    const { container } = await renderWithRouter(<RolesScreen />, '/admin/roles')
    expect(await screen.findByRole('button', { name: 'Quản trị viên · 2' })).toHaveAttribute('aria-pressed', 'true')
    assertScreenContracts(container)
    expect(screen.getByRole('heading', { name: 'Quyền Quản trị viên' })).toBeInTheDocument()
    expect(screen.getByText('Chỉ Super admin gán hoặc thu hồi vai trò Quản trị viên.')).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: 'Danh sách người giữ vai trò' })
    expect(within(table).getByRole('link', { name: 'Người a' })).toHaveAttribute('href', '/admin/users/a')
    expect(within(table).getByRole('button', { name: 'Thu hồi vai trò của Người a' })).toBeDisabled()
  })

  it('lists what the chosen role may do from the permissions the database grants it (P5 5b)', async () => {
    await renderWithRouter(<RolesScreen />, '/admin/roles?role=editor')
    const card = (await screen.findByRole('heading', { name: 'Quyền Biên tập viên' })).closest('section')
    if (card === null) throw new Error('no permission card')
    expect(within(card).getByText('Soạn đề hệ thống và câu hỏi').textContent).toBe('Có: Soạn đề hệ thống và câu hỏi')
    expect(within(card).getByText('Xuất bản và gỡ đề hệ thống').textContent).toBe('Không: Xuất bản và gỡ đề hệ thống')
    expect(within(card).getAllByRole('listitem')).toHaveLength(35)
  })

  it('switches the role, reading its holders from the first page (ACT-A-ROLES-PICK)', async () => {
    const { router } = await renderWithRouter(<RolesScreen />, '/admin/roles')
    await userEvent.click(await screen.findByRole('button', { name: 'Giáo viên · 12' }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ role: 'teacher' }))
    expect(rpc.listRoleHoldersPage).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ filters: { role: 'teacher' }, page: 1 }))
    expect(screen.getByRole('heading', { name: 'Người giữ vai trò Giáo viên' })).toBeInTheDocument()
  })

  it('takes a role back after asking (ACT-A-ROLES-REVOKE)', async () => {
    await renderWithRouter(<RolesScreen />, '/admin/roles?role=editor')
    const table = await screen.findByRole('table', { name: 'Danh sách người giữ vai trò' })
    await userEvent.click(within(table).getByRole('button', { name: 'Thu hồi vai trò của b@example.com' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Thu hồi vai trò Biên tập viên?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thu hồi' }))
    await waitFor(() => expect(rpc.revokeRole).toHaveBeenCalledWith(expect.anything(), 'b', 'editor'))
    await waitFor(() => expect(rpc.listRoles).toHaveBeenCalledTimes(2))
  })

  it('gives a role to an account picked from the list, offering only the roles this admin may give (ACT-A-ROLES-GRANT, ST-A-ROLES-GRANT-PICKER)', async () => {
    await renderWithRouter(<RolesScreen />, '/admin/roles?role=editor')
    await userEvent.click(await screen.findByRole('button', { name: 'Gán vai trò' }))
    const dialog = screen.getByRole('dialog', { name: 'Gán vai trò' })
    assertScreenContracts(dialog)
    await waitFor(() => expect(rpc.searchUsers).toHaveBeenCalledWith(client, '', 8))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gán' }))
    expect(within(dialog).getByText('Chọn một tài khoản.')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByRole('combobox', { name: 'Tài khoản' }), 'ng')
    await waitFor(() => expect(rpc.searchUsers).toHaveBeenLastCalledWith(client, 'ng', 8))
    expect(await screen.findByRole('option', { name: /Bình Trần/ })).toHaveAttribute('aria-disabled', 'true')
    expect(within(screen.getByRole('option', { name: /Bình Trần/ })).getByText('Đã có vai trò này')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('option', { name: /An Nguyễn/ }))
    expect(within(dialog).getByRole('combobox', { name: 'Tài khoản' })).toHaveValue('An Nguyễn')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gán' }))
    await waitFor(() => expect(rpc.grantRole).toHaveBeenCalledWith(expect.anything(), 'an', 'editor'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('says on the field when the picked account is gone, and when the search fails (ST-A-ROLES-GRANT-VALIDATION)', async () => {
    rpc.grantRole.mockRejectedValueOnce({ code: '23503' })
    await renderWithRouter(<RolesScreen />, '/admin/roles?role=editor')
    await userEvent.click(await screen.findByRole('button', { name: 'Gán vai trò' }))
    const dialog = screen.getByRole('dialog', { name: 'Gán vai trò' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tài khoản' }))
    await userEvent.click(await screen.findByRole('option', { name: /An Nguyễn/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gán' }))
    expect(await within(dialog).findByText('Tài khoản này không còn nữa.')).toBeInTheDocument()
    rpc.searchUsers.mockRejectedValue(new Error('down'))
    await userEvent.type(within(dialog).getByRole('combobox', { name: 'Tài khoản' }), 'x')
    expect(await screen.findByText('Không tìm được tài khoản. Thử lại sau.')).toBeInTheDocument()
  })

  it('edits only the permissions of editor and teacher, and offers no edit for admin (ACT-A-ROLES-EDIT)', async () => {
    const { unmount } = await renderWithRouter(<RolesScreen />, '/admin/roles?role=editor')
    expect(await screen.findByRole('link', { name: 'Sửa quyền của vai trò Biên tập viên' })).toHaveAttribute('href', '/admin/roles/editor/edit')
    expect(screen.queryByRole('button', { name: /^Xoá vai trò/ })).toBeNull()
    unmount()
    await renderWithRouter(<RolesScreen />, '/admin/roles?role=admin')
    await screen.findByRole('heading', { name: 'Quyền Quản trị viên' })
    expect(screen.queryByRole('link', { name: /^Sửa/ })).toBeNull()
  })

  it('says when no one holds the role, and when the reads fail (ST-A-ROLES-EMPTY, -ERROR)', async () => {
    rpc.listRoles.mockRejectedValue(new Error('down'))
    rpc.listRoleHoldersPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<RolesScreen />, '/admin/roles')
    expect(await screen.findByText('Không tải được danh sách vai trò.')).toBeInTheDocument()
    expect(await screen.findByText('Chưa có ai giữ vai trò này.')).toBeInTheDocument()
  })

  it('shows a loading card, never an empty permission list, while the roles load', async () => {
    clearRemoteReadCache()
    rpc.listRoles.mockReturnValue(new Promise(() => {}))
    await renderWithRouter(<RolesScreen />, '/admin/roles')
    const card = (await screen.findByRole('heading', { name: /^Quyền / })).closest('section')
    if (card === null) throw new Error('no permission card')
    expect(within(card).queryByText('Chưa có quyền nào được liệt kê.')).toBeNull()
    expect(within(card).getByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
  })

  it('offers to make a role only to whoever holds roles.manage (ACT-A-ROLES-CREATE)', async () => {
    const { unmount } = await renderWithRouter(<RolesScreen />, '/admin/roles')
    expect(await screen.findByRole('link', { name: 'Tạo vai trò' })).toHaveAttribute('href', '/admin/roles/new')
    unmount()
    state.mine = permissionsOf('editor').concat('users.view', 'roles.assign')
    await renderWithRouter(<RolesScreen />, '/admin/roles')
    await screen.findByRole('button', { name: 'Quản trị viên · 2' })
    expect(screen.queryByRole('link', { name: 'Tạo vai trò' })).toBeNull()
  })

  it('edits and deletes a custom role the viewer covers, and only views one holding a permission they lack (ACT-A-ROLES-EDIT)', async () => {
    const { unmount } = await renderWithRouter(<RolesScreen />, '/admin/roles?role=custom_1a2b3c4d')
    expect(await screen.findByRole('heading', { name: 'Quyền Tag editors' })).toBeInTheDocument()
    expect(screen.getByText('Tags and sources')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sửa vai trò Tag editors' })).toHaveAttribute('href', '/admin/roles/custom_1a2b3c4d/edit')
    expect(screen.getByRole('button', { name: 'Xoá vai trò Tag editors' })).toBeInTheDocument()
    unmount()
    await renderWithRouter(<RolesScreen />, '/admin/roles?role=custom_9f8e7d6c')
    expect(await screen.findByText('Vai trò này có quyền bạn không có, nên bạn chỉ xem được.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Sửa vai trò Money' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Xoá vai trò Money' })).toBeNull()
    const table = await screen.findByRole('table', { name: 'Danh sách người giữ vai trò' })
    expect(within(table).getByRole('button', { name: 'Thu hồi vai trò của Người a' })).toBeDisabled()
  })

  it('deletes a custom role after saying how many hold it, then shows the default role (ACT-A-ROLES-DELETE)', async () => {
    const { router } = await renderWithRouter(<RolesScreen />, '/admin/roles?role=custom_1a2b3c4d')
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá vai trò Tag editors' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Xoá vai trò Tag editors?' })
    expect(within(dialog).getByText(/2 người đang giữ vai trò này sẽ mất nó/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá' }))
    await waitFor(() => expect(rpc.deleteRole).toHaveBeenCalledWith(expect.anything(), 'custom_1a2b3c4d'))
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('role', 'custom_1a2b3c4d'))
    await waitFor(() => expect(rpc.listRoles).toHaveBeenCalledTimes(2))
  })
})
