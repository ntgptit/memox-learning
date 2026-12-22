import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearRemoteReadCache } from '@/shared/hooks/remote-read-cache'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminUserRow } from '../data/user-admin'
import { InviteError } from '../data/user-invite'

import { UsersScreen } from './users-screen'

const rpc = vi.hoisted(() => ({ listUsersPage: vi.fn(), inviteUser: vi.fn(), listRoles: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/user-admin', () => ({ listUsersPage: rpc.listUsersPage }))
vi.mock('../data/role-admin', () => ({ listRoles: rpc.listRoles }))
vi.mock('../data/user-invite', async (original) => ({ ...(await original<typeof import('../data/user-invite')>()), inviteUser: rpc.inviteUser }))

const row = (id: string, change: Partial<AdminUserRow> = {}): AdminUserRow => ({
  id,
  email: `${id}@example.com`,
  displayName: `Người ${id}`,
  nativeLanguageId: null,
  learningGoal: null,
  createdAt: '2026-11-01T03:00:00Z',
  lastSignInAt: '2026-12-08T03:00:00Z',
  status: 'active',
  roles: [],
  isSuperAdmin: false,
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  clearRemoteReadCache()
  rpc.listRoles.mockResolvedValue([{ code: 'custom_1a2b3c4d', permissions: ['taxonomy.manage'], name: 'Tag editors', description: '', isSystem: false, holderCount: 1 }])
})

describe('UsersScreen (SCR-A-USERS)', () => {
  it('lists the accounts with their state, roles and last sign-in, each opening its page (ST-A-USERS-LOADED, ACT-A-USERS-OPEN)', async () => {
    rpc.listUsersPage.mockResolvedValue({ rows: [row('lan', { roles: ['editor'] }), row('minh', { status: 'deactivated', lastSignInAt: null, displayName: null }), row('root', { isSuperAdmin: true })], total: 3 })
    const { container } = await renderWithRouter(<UsersScreen />, '/admin/users')
    const table = await screen.findByRole('table', { name: 'Người dùng' })
    expect(within(table).getByRole('link', { name: 'Người lan' })).toHaveAttribute('href', '/admin/users/lan')
    expect(within(table).getByText('Biên tập viên')).toBeInTheDocument()
    expect(within(table).getByText('Đã vô hiệu hoá')).toBeInTheDocument()
    expect(within(table).getByText('Chưa đăng nhập')).toBeInTheDocument()
    expect(within(table).getByText('Super admin')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Người dùng' })).getAllByRole('link')).toHaveLength(3)
    expect(screen.getByText('1–3 / 3 tài khoản')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('pages through with the true total and sends the search on Enter (ST-A-USERS-MORE, ACT-A-USERS-MORE, ACT-A-USERS-SEARCH)', async () => {
    rpc.listUsersPage.mockResolvedValue({ rows: [row('a')], total: 45 })
    const { router } = await renderWithRouter(<UsersScreen />, '/admin/users')
    expect(await screen.findByText('1–20 / 45 tài khoản')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ page: 2 }))
    expect(rpc.listUsersPage).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ page: 2 }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm theo e-mail hoặc tên' }), 'lan{Enter}')
    await waitFor(() => expect(rpc.listUsersPage).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ search: 'lan', page: 1 })))
    expect(screen.getByRole('button', { name: 'Bỏ lọc' })).toBeInTheDocument()
  })

  it('says when nothing matches (ST-A-USERS-EMPTY)', async () => {
    rpc.listUsersPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<UsersScreen />, '/admin/users')
    expect(await screen.findByText('Không có tài khoản nào khớp.')).toBeInTheDocument()
  })

  it('reports a failed read with a retry (ST-A-USERS-ERROR)', async () => {
    rpc.listUsersPage.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [row('a')], total: 1 })
    await renderWithRouter(<UsersScreen />, '/admin/users')
    expect(await screen.findByText('Không tải được tài khoản.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('table', { name: 'Người dùng' })).toBeInTheDocument()
  })

  it('invites by e-mail: checks the address, words the refusal, and reloads after sending (ACT-A-USERS-INVITE)', async () => {
    rpc.listUsersPage.mockResolvedValue({ rows: [row('a')], total: 1 })
    rpc.inviteUser.mockRejectedValueOnce(new InviteError('conflict')).mockResolvedValue('new-id')
    await renderWithRouter(<UsersScreen />, '/admin/users')
    await userEvent.click(await screen.findByRole('button', { name: 'Mời người dùng' }))
    const dialog = screen.getByRole('dialog', { name: 'Mời người dùng mới' })
    const field = within(dialog).getByLabelText('E-mail')
    await userEvent.type(field, 'not-an-address')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))
    expect(within(dialog).getByText('Email không hợp lệ.')).toBeInTheDocument()
    expect(rpc.inviteUser).not.toHaveBeenCalled()
    await userEvent.clear(field)
    await userEvent.type(field, 'moi@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))
    expect(await within(dialog).findByText('E-mail này đã có tài khoản.')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(rpc.inviteUser).toHaveBeenLastCalledWith(expect.anything(), 'moi@example.com')
    await waitFor(() => expect(rpc.listUsersPage).toHaveBeenCalledTimes(2))
  })

  it('names a custom role on the chip, not by its code', async () => {
    rpc.listUsersPage.mockResolvedValue({ rows: [row('lan', { roles: ['custom_1a2b3c4d'] })], total: 1 })
    await renderWithRouter(<UsersScreen />, '/admin/users')
    const table = await screen.findByRole('table', { name: 'Người dùng' })
    expect(await within(table).findByText('Tag editors')).toBeInTheDocument()
    expect(within(table).queryByText('custom_1a2b3c4d')).not.toBeInTheDocument()
  })

  it('opens the quick-inspect sheet and steps across neighbours (ST-A-USERS-QUICK-SHEET, ACT-A-USERS-QUICK-SHEET-STEP)', async () => {
    rpc.listUsersPage.mockResolvedValue({ rows: [row('lan'), row('minh')], total: 2 })
    await renderWithRouter(<UsersScreen />, '/admin/users')
    const table = await screen.findByRole('table', { name: 'Người dùng' })
    await userEvent.click(within(table).getByRole('button', { name: 'Xem nhanh Người lan' }))
    const sheet = await screen.findByRole('dialog', { name: 'Người lan' })
    expect(within(sheet).getByText('lan@example.com')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Tài khoản trước' })).toBeDisabled()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Tài khoản sau' }))
    expect(within(sheet).getByText('minh@example.com')).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'Mở trang chi tiết' })).toHaveAttribute('href', '/admin/users/minh')
  })
})
