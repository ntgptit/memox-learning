import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'
import { permissionsOf } from '../../../tests/system-role-permissions'

import { AccountMenu, PhoneAccountLink } from './account-menu'

const sync = vi.hoisted(() => ({ pending: 0, permissions: [] as string[], signOut: vi.fn(async () => {}), supportOn: true, supportUnread: false }))
vi.mock('@/features/support', () => ({ useSupportEnabled: () => sync.supportOn, useSupportUnread: () => sync.supportUnread }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'learner-1', email: 'hoa@example.com' } } } }),
  useMyPermissions: () => ({ status: 'ready', permissions: sync.permissions, fresh: true }),
}))
vi.mock('../providers/sync-context', () => ({
  useAppSync: () => ({ state: { status: 'idle' }, pendingChangeCount: async () => sync.pending, signOut: sync.signOut }),
}))

function open(canTeach = false) {
  const root = createRootRoute({ component: () => <AccountMenu canTeach={canTeach} /> })
  renderWithIntl(<RouterProvider router={createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ['/'] }) })} />)
}

describe('AccountMenu', () => {
  beforeEach(() => {
    sync.pending = 0
    sync.permissions = []
    sync.supportOn = true
    sync.supportUnread = false
    sync.signOut.mockClear()
  })

  it('marks the avatar and Trợ giúp while the support team’s answer is unread, only while support is on (ACT-C-SHELL-SUPPORT-ENTRY)', async () => {
    const user = userEvent.setup()
    sync.supportUnread = true
    open()
    await user.click(await screen.findByRole('button', { name: 'Tài khoản, đội hỗ trợ có câu trả lời mới' }))
    expect(await screen.findByRole('menuitem', { name: /^Trợ giúp\s*Nhắn cho đội hỗ trợ, có câu trả lời mới$/ })).toHaveAttribute('href', '/help')
  })

  it('names the unread answer on the phone avatar too', async () => {
    sync.supportUnread = true
    const root = createRootRoute({ component: () => <PhoneAccountLink /> })
    renderWithIntl(<RouterProvider router={createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ['/'] }) })} />)
    expect(await screen.findByRole('link', { name: 'Tôi, đội hỗ trợ có câu trả lời mới' })).toHaveAttribute('href', '/menu')
  })

  it('shows no mark when the answer is read or support is off', async () => {
    const user = userEvent.setup()
    sync.supportUnread = true
    sync.supportOn = false
    open()
    await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    expect(await screen.findByRole('menuitem', { name: 'Trợ giúp' })).toBeInTheDocument()
  })

  it('lists the learner’s own pages, Giảng dạy for a teacher and the admin site for an admin', async () => {
    const user = userEvent.setup()
    sync.permissions = permissionsOf('admin')
    open(true)
    await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    const names = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    expect(names).toEqual(['Tiến độ', 'Chuỗi ngày học', 'Giảng dạy', 'Cài đặt', 'Trợ giúp', 'Trang quản trị', 'Đăng xuất'])
  })

  it('opens the admin site for an editor, who has admin pages but not the overview', async () => {
    const user = userEvent.setup()
    sync.permissions = permissionsOf('editor')
    open()
    await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    expect(await screen.findByRole('menuitem', { name: 'Trang quản trị' })).toBeInTheDocument()
  })

  it('has no admin site for a learner without admin pages', async () => {
    const user = userEvent.setup()
    sync.permissions = permissionsOf('teacher')
    open()
    await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    await screen.findByRole('menuitem', { name: 'Đăng xuất' })
    expect(screen.queryByRole('menuitem', { name: 'Trang quản trị' })).not.toBeInTheDocument()
  })

  it('signs out at once when every change has synced', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Đăng xuất' }))
    await waitFor(() => expect(sync.signOut).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks first when changes have not synced, and keeps them when the learner cancels', async () => {
    const user = userEvent.setup()
    sync.pending = 3
    open()
    await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Đăng xuất' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Còn thay đổi chưa đồng bộ' })
    expect(dialog).toHaveTextContent('3 thay đổi trên máy này chưa lên máy chủ')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(sync.signOut).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Tài khoản' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Đăng xuất' }))
    await user.click(await screen.findByRole('button', { name: 'Vẫn đăng xuất' }))
    await waitFor(() => expect(sync.signOut).toHaveBeenCalledTimes(1))
  })
})
