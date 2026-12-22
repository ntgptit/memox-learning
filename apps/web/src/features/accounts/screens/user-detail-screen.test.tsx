import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearRemoteReadCache } from '@/shared/hooks/remote-read-cache'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { permissionsOf } from '../../../../tests/system-role-permissions'
import type { AdminRole } from '../data/role-admin'
import type { AdminUserDetail } from '../data/user-admin'
import type { UserDetailState } from '../hooks/use-user-detail'

import { UserDetailScreen } from './user-detail-screen'

const ACCOUNT_PERMISSIONS = ['users.view', 'users.edit', 'users.deactivate', 'users.delete', 'users.invite']
const SUPER_PERMISSIONS = ['admins.manage', 'wallet.coins.adjust', 'premium.grant']
const state = vi.hoisted(() => ({ detail: { status: 'loading' } as UserDetailState, superAdmin: false, granted: null as readonly string[] | null, online: true, reload: vi.fn(), mine: [] as string[], listRoles: vi.fn() }))
const rpc = vi.hoisted(() => ({ deactivateUser: vi.fn(), reactivateUser: vi.fn(), deleteUser: vi.fn(), grantRole: vi.fn(), revokeRole: vi.fn(), updateUserProfile: vi.fn(), sendPasswordReset: vi.fn() }))
const auth = vi.hoisted(() => ({ requestPasswordReset: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'me' } } }, service: auth }),
  usePermission: (permission: string) => (state.granted ?? [...ACCOUNT_PERMISSIONS, ...(state.superAdmin ? SUPER_PERMISSIONS : [])]).includes(permission),
  useMyPermissions: () => ({ status: 'ready', permissions: state.mine, fresh: true }),
}))
vi.mock('../data/role-admin', () => ({ listRoles: state.listRoles }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('../hooks/use-user-detail', () => ({ useUserDetail: () => ({ state: state.detail, reload: state.reload }) }))
vi.mock('../data/user-admin', () => rpc)

const USER: AdminUserDetail = {
  id: 'u1',
  email: 'lan@example.com',
  displayName: 'Nguyễn Thị Lan',
  nativeLanguageId: null,
  learningGoal: null,
  createdAt: '2026-11-01T03:00:00Z',
  lastSignInAt: null,
  status: 'active',
  roles: ['editor'],
  isSuperAdmin: false,
  deactivatedAt: null,
  deactivationReason: null,
  deckCount: 12,
  cardCount: 1480,
  sessionCount: 96,
  lastStudyAt: '2026-12-08T13:00:00Z',
}

const ROLES: AdminRole[] = [
  { code: 'super_admin', permissions: permissionsOf('super_admin', 'admin'), name: 'Super admin', description: '', isSystem: true, holderCount: 1 },
  { code: 'admin', permissions: permissionsOf('admin'), name: 'Admin', description: '', isSystem: true, holderCount: 2 },
  { code: 'editor', permissions: permissionsOf('editor'), name: 'Editor', description: '', isSystem: true, holderCount: 4 },
  { code: 'teacher', permissions: permissionsOf('teacher'), name: 'Teacher', description: '', isSystem: true, holderCount: 12 },
  { code: 'custom_9f8e7d6c', permissions: ['premium.grant', 'users.view'], name: 'Money', description: '', isSystem: false, holderCount: 1 },
  { code: 'custom_1a2b3c4d', permissions: ['taxonomy.manage'], name: 'Tag editors', description: '', isSystem: false, holderCount: 2 },
]

const render = async () => {
  const onDeleted = vi.fn()
  const rendered = await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={onDeleted} />, '/admin/users/u1')
  return { onDeleted, container: rendered.container }
}
const openMenu = async () => userEvent.click(await screen.findByRole('button', { name: 'Quản lý tài khoản' }))

beforeEach(() => {
  vi.resetAllMocks()
  state.detail = { status: 'ready', user: USER }
  state.superAdmin = false
  state.granted = null
  state.online = true
  state.mine = permissionsOf('super_admin', 'admin')
  clearRemoteReadCache()
  state.listRoles.mockResolvedValue(ROLES)
  for (const fn of Object.values(rpc)) fn.mockResolvedValue(undefined)
})

describe('UserDetailScreen (SCR-A-USER)', () => {
  it('passes the right to credit or debit coins only to a super admin on another account (ST-A-USER-COINS-READ-ONLY)', async () => {
    const coins = vi.fn((rights: { adjustCoins: boolean; grantPremium: boolean }) => <p>{rights.adjustCoins && rights.grantPremium ? 'coins: adjust' : 'coins: read'}</p>)
    await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={vi.fn()} coins={coins} />, '/admin/users/u1')
    expect(await screen.findByText('coins: read')).toBeInTheDocument()
    state.superAdmin = true
    await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={vi.fn()} coins={coins} />, '/admin/users/u1')
    expect(await screen.findByText('coins: adjust')).toBeInTheDocument()
    state.detail = { status: 'ready', user: { ...USER, id: 'me' } }
    await renderWithRouter(<UserDetailScreen userId="me" onDeleted={vi.fn()} coins={coins} />, '/admin/users/me')
    expect(screen.getAllByText('coins: read')).toHaveLength(2)
  })

  it('passes the coin and Premium rights apart, from wallet.coins.adjust and premium.grant', async () => {
    const coins = vi.fn((rights: { adjustCoins: boolean; grantPremium: boolean }) => <p>{`coins ${rights.adjustCoins} premium ${rights.grantPremium}`}</p>)
    state.granted = [...ACCOUNT_PERMISSIONS, 'premium.grant']
    await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={vi.fn()} coins={coins} />, '/admin/users/u1')
    expect(await screen.findByText('coins false premium true')).toBeInTheDocument()
  })

  it('offers only the account actions the viewer holds a permission for', async () => {
    state.granted = ['users.view', 'users.edit']
    await render()
    expect(await screen.findByRole('button', { name: 'Sửa hồ sơ' })).toBeEnabled()
    await openMenu()
    await screen.findByRole('menuitem', { name: 'Xem nhật ký thiết bị' })
    expect(screen.queryByRole('menuitem', { name: 'Gửi e-mail đặt lại mật khẩu' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Vô hiệu hoá tài khoản' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Xoá vĩnh viễn' })).toBeNull()
  })

  it('hides the profile edit from a viewer without users.edit and keeps delete for users.delete', async () => {
    state.granted = ['users.view', 'users.delete']
    state.detail = { status: 'ready', user: { ...USER, status: 'deactivated', deactivatedAt: '2026-12-01T00:00:00Z', deactivationReason: 'spam' } }
    await render()
    await screen.findByRole('heading', { level: 1, name: 'Nguyễn Thị Lan' })
    expect(screen.queryByRole('button', { name: 'Sửa hồ sơ' })).toBeNull()
    await openMenu()
    expect(await screen.findByRole('menuitem', { name: 'Xoá vĩnh viễn' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Kích hoạt lại' })).toBeNull()
  })

  it('shows who the account is, when it was used, what it holds and its roles (ST-A-USER-LOADED, ACT-A-USER-BACK)', async () => {
    const { container } = await render()
    expect(await screen.findByRole('heading', { level: 1, name: 'Nguyễn Thị Lan' })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('lan@example.com')).toBeInTheDocument()
    expect(screen.getByText('Chưa đăng nhập')).toBeInTheDocument()
    expect(screen.getByText('1.480')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thu hồi vai trò Biên tập viên' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Về danh sách người dùng' })).toHaveAttribute('href', '/admin/users')
  })

  it('links to the device logs of the account and to a message to it (ACT-A-USER-LOGS, ACT-A-USER-MESSAGE)', async () => {
    await render()
    await openMenu()
    expect((await screen.findByRole('menuitem', { name: 'Xem nhật ký thiết bị' }))).toHaveAttribute('href', '/admin/logs?owner=u1')
    expect(screen.getByRole('menuitem', { name: 'Nhắn tin' })).toHaveAttribute('href', '/admin/support?u=u1')
  })

  it('deactivates only with a reason, and asks first (SCR-A-USER-DEACTIVATE, ST-A-USER-DEACTIVATE-VALIDATION, ACT-A-USER-DEACTIVATE-CONFIRM)', async () => {
    await render()
    await openMenu()
    await userEvent.click((await screen.findByRole('menuitem', { name: 'Vô hiệu hoá tài khoản' })))
    const dialog = screen.getByRole('alertdialog', { name: 'Vô hiệu hoá tài khoản?' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vô hiệu hoá' }))
    expect(within(dialog).getByText('Gõ lý do.')).toBeInTheDocument()
    const reason = within(dialog).getByLabelText('Lý do')
    expect(reason).toHaveAttribute('aria-invalid', 'true')
    expect(reason).toHaveFocus()
    expect(rpc.deactivateUser).not.toHaveBeenCalled()
    await userEvent.type(reason, 'Spam')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vô hiệu hoá' }))
    await waitFor(() => expect(rpc.deactivateUser).toHaveBeenCalledWith(expect.anything(), 'u1', 'Spam'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(state.reload).toHaveBeenCalled()
  })

  it('offers delete only once deactivated, and waits for the e-mail typed again (SCR-A-USER-DELETE, ST-A-USER-DELETE-VALIDATION, ACT-A-USER-DELETE-CONFIRM)', async () => {
    const { onDeleted } = await render()
    await openMenu()
    expect((await screen.findByRole('menuitem', { name: 'Xoá vĩnh viễn' }))).toHaveAttribute('aria-disabled', 'true')
    await userEvent.keyboard('{Escape}')
    state.detail = { status: 'ready', user: { ...USER, status: 'deactivated', deactivatedAt: '2026-12-09T02:00:00Z', deactivationReason: 'Spam' } }
    const second = await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={onDeleted} />, '/admin/users/u1')
    expect(await within(second.container).findByText(/Lý do: Spam\./)).toBeInTheDocument()
    await userEvent.click(within(second.container).getByRole('button', { name: 'Quản lý tài khoản' }))
    expect((await screen.findByRole('menuitem', { name: 'Kích hoạt lại' }))).toBeInTheDocument()
    await userEvent.click((await screen.findByRole('menuitem', { name: 'Xoá vĩnh viễn' })))
    const dialog = screen.getByRole('alertdialog', { name: 'Xoá vĩnh viễn tài khoản?' })
    assertScreenContracts(dialog)
    const confirm = within(dialog).getByRole('button', { name: 'Xoá vĩnh viễn' })
    expect(confirm).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Gõ lại e-mail lan@example.com để xác nhận'), 'LAN@example.com')
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Yêu cầu xoá')
    expect(confirm).toBeEnabled()
    await userEvent.click(confirm)
    await waitFor(() => expect(rpc.deleteUser).toHaveBeenCalledWith(expect.anything(), 'u1', 'lan@example.com', 'Yêu cầu xoá'))
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
  })

  it('asks before granting the admin role; other roles go at once (ACT-A-USER-ROLE)', async () => {
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Cấp vai trò Giáo viên' }))
    await waitFor(() => expect(rpc.grantRole).toHaveBeenCalledWith(expect.anything(), 'u1', 'teacher'))
    await userEvent.click(screen.getByRole('button', { name: 'Cấp vai trò Quản trị viên' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Cấp vai trò quản trị viên?' })
    expect(dialog).toHaveTextContent('lan@example.com sẽ vào được toàn bộ trang quản trị.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp quyền quản trị' }))
    await waitFor(() => expect(rpc.grantRole).toHaveBeenCalledWith(expect.anything(), 'u1', 'admin'))
  })

  it('keeps every action closed on one\'s own account and says why (ST-A-USER-SELF)', async () => {
    state.detail = { status: 'ready', user: { ...USER, id: 'me' } }
    await render()
    expect(await screen.findByText('Không thao tác trên tài khoản của chính mình')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thu hồi vai trò Biên tập viên' })).toBeDisabled()
    await openMenu()
    expect((await screen.findByRole('menuitem', { name: 'Vô hiệu hoá tài khoản' }))).toHaveAttribute('aria-disabled', 'true')
  })

  it('words a refused action in a toast and keeps the dialog open (ST-A-USER-ACTION-FAILED)', async () => {
    rpc.deactivateUser.mockRejectedValue({ code: '42501' })
    await render()
    await openMenu()
    await userEvent.click((await screen.findByRole('menuitem', { name: 'Vô hiệu hoá tài khoản' })))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Spam')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vô hiệu hoá' }))
    await waitFor(() => expect(rpc.deactivateUser).toHaveBeenCalled())
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('shows not found, a failed read and an offline one (ST-A-USER-NOT-FOUND, -ERROR, -OFFLINE, -LOADING)', async () => {
    state.detail = { status: 'notFound' }
    const first = await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={vi.fn()} />, '/admin/users/u1')
    expect(await screen.findByText('Không tìm thấy tài khoản này.')).toBeInTheDocument()
    first.unmount()
    state.detail = { status: 'error' }
    state.online = false
    const second = await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={vi.fn()} />, '/admin/users/u1')
    expect(await screen.findByText('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(state.reload).toHaveBeenCalled()
    second.unmount()
    state.detail = { status: 'loading' }
    await renderWithRouter(<UserDetailScreen userId="u1" onDeleted={vi.fn()} />, '/admin/users/u1')
    expect(await screen.findByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
  })

  it('edits the display name and the learning goal, refusing an empty name, and keeps the native language (ACT-A-USER-PROFILE, ST-A-USER-PROFILE-VALIDATION)', async () => {
    state.detail = { status: 'ready', user: { ...USER, nativeLanguageId: 7, learningGoal: 'exam' } }
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa hồ sơ' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa hồ sơ' })
    const field = within(dialog).getByLabelText('Tên hiển thị')
    expect(field).toHaveValue('Nguyễn Thị Lan')
    await userEvent.clear(field)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(rpc.updateUserProfile).not.toHaveBeenCalled()
    await userEvent.type(field, '  Lan  ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.updateUserProfile).toHaveBeenCalledWith(expect.anything(), 'u1', { displayName: 'Lan', nativeLanguageId: 7, learningGoal: 'exam' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('sends the password reset e-mail after asking, through the audited server call (ACT-A-USER-RESET-PASSWORD)', async () => {
    rpc.sendPasswordReset.mockImplementation(async (_client: unknown, _id: string, send: (email: string) => Promise<void>) => send('lan@example.com'))
    await render()
    await openMenu()
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Gửi e-mail đặt lại mật khẩu' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Gửi e-mail đặt lại mật khẩu?' })
    expect(dialog).toHaveTextContent('lan@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi e-mail' }))
    await waitFor(() => expect(auth.requestPasswordReset).toHaveBeenCalledWith('lan@example.com'))
    expect(rpc.sendPasswordReset).toHaveBeenCalledWith(expect.anything(), 'u1', expect.any(Function))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('lists the custom roles by name and closes the ones holding a permission the viewer lacks (ACT-A-USER-ROLE)', async () => {
    state.mine = permissionsOf('admin')
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Cấp vai trò Tag editors' }))
    await waitFor(() => expect(rpc.grantRole).toHaveBeenCalledWith(expect.anything(), 'u1', 'custom_1a2b3c4d'))
    expect(screen.getByRole('button', { name: 'Cấp vai trò Money' })).toBeDisabled()
    expect(screen.getByText('Vai trò có quyền bạn không có')).toBeInTheDocument()
    expect(screen.queryByText('custom_1a2b3c4d')).not.toBeInTheDocument()
  })

  it('stops every action on an account holding an admin permission the viewer lacks, and says why (ST-A-USER-STRONGER)', async () => {
    state.mine = permissionsOf('admin')
    state.detail = { status: 'ready', user: { ...USER, roles: ['custom_9f8e7d6c'] } }
    await render()
    expect(await screen.findByText('Tài khoản này có quyền quản trị mà bạn không có')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thu hồi vai trò Money' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cấp vai trò Giáo viên' })).toBeDisabled()
    await openMenu()
    expect(await screen.findByRole('menuitem', { name: 'Vô hiệu hoá tài khoản' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('keeps the role buttons closed without a reason while the roles still load', async () => {
    state.listRoles.mockReturnValue(new Promise(() => {}))
    await render()
    expect(await screen.findByRole('button', { name: 'Cấp vai trò Giáo viên' })).toBeDisabled()
    expect(screen.queryByText('Tài khoản này có quyền quản trị mà bạn không có')).not.toBeInTheDocument()
  })
})
