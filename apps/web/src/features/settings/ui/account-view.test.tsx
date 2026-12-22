import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AccountView, type AccountViewProps } from './account-view'

function setup(overrides: Partial<AccountViewProps> = {}) {
  const props: AccountViewProps = {
    name: 'Hoa',
    email: 'hoa@example.com',
    initial: 'H',
    pictureUrl: null,
    profileLine: 'Hoa · Tiếng Việt · Luyện thi',
    canEditProfile: true,
    onEditProfile: vi.fn(),
    canChangePassword: true,
    onChangePassword: vi.fn(),
    signOut: <li>sign-out</li>,
    ...overrides,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <AccountView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('AccountView (SCR-C-SETTINGS-ACCOUNT)', () => {
  it('shows no Quản trị group to a learner, and the site sign-in opens to an admin (ST-C-SETTINGS-ACCOUNT-ADMIN, ACT-C-SETTINGS-ACCOUNT-DEFAULT-SITE)', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const items = [
      { value: 'ask', label: 'Hỏi mỗi lần' },
      { value: 'client', label: 'Trang học' },
      { value: 'admin', label: 'Trang quản trị' },
    ]
    setup()
    expect(screen.queryByRole('combobox', { name: 'Trang mặc định khi đăng nhập' })).toBeNull()
    cleanup()
    setup({ defaultSite: { value: 'ask', items, onChange } })
    expect(screen.getByRole('heading', { name: 'Quản trị' })).toBeInTheDocument()
    const select = screen.getByRole('combobox', { name: 'Trang mặc định khi đăng nhập' })
    expect(select).toHaveTextContent('Hỏi mỗi lần')
    await user.click(select)
    await user.click(await screen.findByRole('option', { name: 'Trang quản trị' }))
    expect(onChange).toHaveBeenCalledWith('admin')
  })

  it('names who is signed in and opens the profile from its row', async () => {
    const user = userEvent.setup()
    const props = setup()
    expect(screen.getByRole('heading', { name: 'Hoa' })).toBeInTheDocument()
    expect(screen.getByText('hoa@example.com')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Sửa hồ sơ/ }))
    expect(props.onEditProfile).toHaveBeenCalledTimes(1)
    expect(screen.getByText('sign-out')).toBeInTheDocument()
    expect(screen.getAllByRole('list')).toHaveLength(3)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('shuts the profile row while the profile cannot be read', () => {
    setup({ canEditProfile: false, profileLine: 'Cần kết nối mạng để xem và sửa hồ sơ' })
    expect(screen.getByRole('button', { name: /Sửa hồ sơ/ })).toBeDisabled()
  })
})

describe('AccountView password row (ACT-C-SETTINGS-ACCOUNT-PASSWORD)', () => {
  it('opens the password dialog, and is shut without the sign-in service (ST-C-SETTINGS-ACCOUNT-PASSWORD-UNAVAILABLE)', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('button', { name: /Đổi mật khẩu/ }))
    expect(props.onChangePassword).toHaveBeenCalledTimes(1)
  })

  it('says the sign-in service is unavailable and shuts the row', () => {
    setup({ canChangePassword: false })
    const row = screen.getByRole('button', { name: /Đổi mật khẩu/ })
    expect(row).toBeDisabled()
    expect(row).toHaveTextContent('Chưa thể kết nối máy chủ đăng nhập.')
  })
})
