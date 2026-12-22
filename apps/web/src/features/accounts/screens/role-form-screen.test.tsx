import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearRemoteReadCache } from '@/shared/hooks/remote-read-cache'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { permissionsOf } from '../../../../tests/system-role-permissions'
import type { AdminRole } from '../data/role-admin'

import { RoleFormScreen } from './role-form-screen'

const state = vi.hoisted(() => ({ mine: [] as string[] }))
const rpc = vi.hoisted(() => ({ listRoles: vi.fn(), saveRole: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/role-admin', () => ({ listRoles: rpc.listRoles, saveRole: rpc.saveRole }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  usePermission: (permission: string) => state.mine.includes(permission),
  useMyPermissions: () => ({ status: 'ready', permissions: state.mine, fresh: true }),
}))

const ROLES: AdminRole[] = [
  { code: 'admin', permissions: permissionsOf('admin'), name: 'Admin', description: '', isSystem: true, holderCount: 2 },
  { code: 'editor', permissions: permissionsOf('editor'), name: 'Editor', description: 'Content editors', isSystem: true, holderCount: 4 },
  { code: 'teacher', permissions: permissionsOf('teacher'), name: 'Teacher', description: '', isSystem: true, holderCount: 12 },
  { code: 'custom_1a2b3c4d', permissions: ['taxonomy.manage'], name: 'Tag editors', description: 'Tags and sources', isSystem: false, holderCount: 2 },
  { code: 'custom_9f8e7d6c', permissions: ['premium.grant', 'users.view'], name: 'Money', description: '', isSystem: false, holderCount: 1 },
]

beforeEach(() => {
  vi.resetAllMocks()
  clearRemoteReadCache()
  state.mine = permissionsOf('admin')
  rpc.listRoles.mockResolvedValue(ROLES)
  rpc.saveRole.mockResolvedValue('custom_5e6f7a8b')
})

describe('RoleFormScreen (SCR-A-ROLE-FORM)', () => {
  it('makes a role of the permissions the viewer holds and opens it on the Roles page (ACT-A-ROLE-FORM-SAVE)', async () => {
    const { router, container } = await renderWithRouter(<RoleFormScreen code={null} />, '/admin/roles/new')
    await userEvent.type(await screen.findByLabelText('Tên vai trò'), 'Story team')
    assertScreenContracts(container)
    const stories = screen.getByRole('group', { name: 'Truyện' })
    await userEvent.click(within(stories).getByRole('checkbox', { name: 'Soạn và xuất bản truyện' }))
    expect(screen.queryByRole('checkbox', { name: 'Cấp và thu hồi Premium' })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: 'Tạo lớp, đề và media cá nhân' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Tạo vai trò' }))
    await waitFor(() => expect(rpc.saveRole).toHaveBeenCalledWith(client, null, { name: 'Story team', description: '', permissions: ['stories.edit'] }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/roles'))
    expect(router.state.location.search).toMatchObject({ role: 'custom_5e6f7a8b' })
  })

  it('says what is missing on the fields and sends nothing (ST-A-ROLE-FORM-INVALID)', async () => {
    await renderWithRouter(<RoleFormScreen code={null} />, '/admin/roles/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo vai trò' }))
    expect(screen.getByText('Nhập tên vai trò.')).toBeInTheDocument()
    expect(screen.getByText('Chọn ít nhất một quyền.')).toBeInTheDocument()
    expect(rpc.saveRole).not.toHaveBeenCalled()
  })

  it('shows a name another role has on the name field and keeps what was typed (ST-A-ROLE-FORM-NAME-TAKEN)', async () => {
    rpc.saveRole.mockRejectedValue({ code: '23505' })
    await renderWithRouter(<RoleFormScreen code={null} />, '/admin/roles/new')
    await userEvent.type(await screen.findByLabelText('Tên vai trò'), 'tag EDITORS')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Quản lý nhãn và nguồn học liệu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tạo vai trò' }))
    expect(await screen.findByText('Tên này đã có vai trò khác dùng.')).toBeInTheDocument()
    expect(screen.getByLabelText('Tên vai trò')).toHaveValue('tag EDITORS')
    expect(screen.getByRole('checkbox', { name: 'Quản lý nhãn và nguồn học liệu' })).toBeChecked()
  })

  it('edits a custom role from what it holds now (ACT-A-ROLE-FORM-SAVE)', async () => {
    await renderWithRouter(<RoleFormScreen code="custom_1a2b3c4d" />, '/admin/roles/custom_1a2b3c4d/edit')
    expect(await screen.findByRole('heading', { name: 'Sửa vai trò Tag editors' })).toBeInTheDocument()
    expect(screen.getByLabelText('Tên vai trò')).toHaveValue('Tag editors')
    expect(screen.getByLabelText('Mô tả')).toHaveValue('Tags and sources')
    expect(screen.getByRole('checkbox', { name: 'Quản lý nhãn và nguồn học liệu' })).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveRole).toHaveBeenCalledWith(client, 'custom_1a2b3c4d', { name: 'Tag editors', description: 'Tags and sources', permissions: ['taxonomy.manage'] }))
  })

  it('changes only the permissions of the editor role, its name and description shown as text (ACT-A-ROLE-FORM-SAVE, ST-A-ROLE-FORM-LOADED)', async () => {
    const { router } = await renderWithRouter(<RoleFormScreen code="editor" />, '/admin/roles/editor/edit')
    expect(await screen.findByRole('heading', { name: 'Sửa quyền của vai trò Biên tập viên' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Tên vai trò')).toBeNull()
    expect(screen.queryByLabelText('Mô tả')).toBeNull()
    expect(screen.getByText('Vai trò hệ thống: tên và mô tả giữ nguyên, chỉ đổi quyền.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Soạn và xuất bản truyện' })).toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Trả lời hộp thư hỗ trợ' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    await waitFor(() =>
      expect(rpc.saveRole).toHaveBeenCalledWith(client, 'editor', { name: 'Editor', description: 'Content editors', permissions: [...permissionsOf('editor'), 'support.answer'] }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/roles'))
  })

  it('keeps teach.personal on the teacher role while its admin permissions change', async () => {
    await renderWithRouter(<RoleFormScreen code="teacher" />, '/admin/roles/teacher/edit')
    expect(await screen.findByText('Giáo viên luôn giữ quyền tạo lớp và soạn đề cá nhân.')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Tạo lớp, đề và media cá nhân' })).toBeNull()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Trả lời hộp thư hỗ trợ' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveRole).toHaveBeenCalledWith(client, 'teacher', expect.objectContaining({ permissions: ['teach.personal', 'support.answer'] })))
  })

  it.each([
    ['the admin role', 'admin', 'Quyền của Super admin và Quản trị viên không sửa ở đây.'],
    ['an unknown code', 'custom_00000000', 'Không có vai trò này.'],
    ['a role holding a permission the viewer lacks', 'custom_9f8e7d6c', 'Vai trò này có quyền bạn không có, nên bạn chỉ xem được.'],
  ])('shows no form for %s (ST-A-ROLE-FORM-BLOCKED)', async (_, code, words) => {
    await renderWithRouter(<RoleFormScreen code={code} />, `/admin/roles/${code}/edit`)
    expect(await screen.findByText(words)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Về trang Vai trò' })).toHaveAttribute('href', '/admin/roles')
  })

  it('shows no form to whoever lacks roles.manage (ST-A-ROLE-FORM-BLOCKED)', async () => {
    state.mine = permissionsOf('editor')
    await renderWithRouter(<RoleFormScreen code={null} />, '/admin/roles/new')
    expect(await screen.findByText('Bạn không có quyền tạo hay sửa vai trò.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tạo vai trò' })).toBeNull()
  })
})
