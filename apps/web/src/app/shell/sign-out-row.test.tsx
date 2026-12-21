import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { SignOutRow } from './sign-out-row'

const sync = vi.hoisted(() => ({ pending: 0, fail: false, signOut: vi.fn(async () => {}) }))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('../providers/sync-context', () => ({
  useAppSync: () => ({
    state: { status: 'idle' },
    pendingChangeCount: async () => sync.pending,
    signOut: async () => {
      sync.signOut()
      if (sync.fail) throw new Error('offline')
    },
  }),
}))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast.add, close: vi.fn() }) }))

describe('SignOutRow (S39, S42 Tài khoản; ACT-C-SETTINGS-ACCOUNT-SIGN-OUT)', () => {
  beforeEach(() => {
    sync.pending = 0
    sync.fail = false
    sync.signOut.mockClear()
    toast.add.mockClear()
  })

  it('signs out at once when every change has synced', async () => {
    const user = userEvent.setup()
    renderWithIntl(<ul><SignOutRow /></ul>)
    await user.click(screen.getByRole('button', { name: /Đăng xuất/ }))
    await waitFor(() => expect(sync.signOut).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks first with the count of unsynced changes; Huỷ keeps them (ST-C-SETTINGS-ACCOUNT-SIGN-OUT, ST-C-SHELL-SIGN-OUT-PENDING)', async () => {
    const user = userEvent.setup()
    sync.pending = 2
    renderWithIntl(<ul><SignOutRow /></ul>)
    await user.click(screen.getByRole('button', { name: /Đăng xuất/ }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('2 thay đổi')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(sync.signOut).not.toHaveBeenCalled()
  })

  it('says once when signing out fails (ST-C-SETTINGS-ACCOUNT-SIGN-OUT-FAILED, ST-C-SHELL-SIGN-OUT-FAILED)', async () => {
    const user = userEvent.setup()
    sync.fail = true
    renderWithIntl(<ul><SignOutRow /></ul>)
    await user.click(screen.getByRole('button', { name: /Đăng xuất/ }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa đăng xuất được. Vui lòng thử lại.', type: 'error' })))
  })
})
