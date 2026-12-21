import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { SettingsGroupPage } from './settings-group-page'

type Choice = { value: string; items: readonly { value: string; label: string }[]; onChange: (value: string) => void } | null
const admin = vi.hoisted(() => ({ isAdmin: false, site: 'ask', chooseSite: vi.fn() }))
vi.mock('@/features/admin', () => ({
  DEFAULT_SITES: ['ask', 'client', 'admin'],
  useAdminAccess: () => (admin.isAdmin ? 'granted' : 'denied'),
  useAdminLink: () => ({ isAdmin: admin.isAdmin, site: admin.site, chooseSite: admin.chooseSite, openAdmin: vi.fn() }),
}))
vi.mock('./sign-out-row', () => ({ SignOutRow: () => null }))
vi.mock('@/features/settings/screens/settings-group-screen', () => ({
  SettingsGroupScreen: ({ defaultSite }: { defaultSite: Choice }) =>
    defaultSite === null ? (
      <p>no admin group</p>
    ) : (
      <div>
        <p>{`site: ${defaultSite.value}`}</p>
        {defaultSite.items.map((item) => (
          <button key={item.value} type="button" onClick={() => defaultSite.onChange(item.value)}>
            {item.label}
          </button>
        ))}
        <button type="button" onClick={() => defaultSite.onChange('elsewhere')}>
          bad
        </button>
      </div>
    ),
}))

beforeEach(() => {
  admin.isAdmin = false
  admin.site = 'ask'
  admin.chooseSite.mockReset()
})

describe('SettingsGroupPage (SCR-C-SETTINGS-ACCOUNT, ACT-C-SETTINGS-ACCOUNT-DEFAULT-SITE)', () => {
  it('passes no landing-site choice for a learner', () => {
    renderWithIntl(<SettingsGroupPage group="account" />)
    expect(screen.getByText('no admin group')).toBeInTheDocument()
  })

  it('passes the remembered site and the three choices to an admin, and saves a known choice only', async () => {
    admin.isAdmin = true
    admin.site = 'client'
    renderWithIntl(<SettingsGroupPage group="account" />)
    expect(screen.getByText('site: client')).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Hỏi mỗi lần', 'Trang học', 'Trang quản trị', 'bad'])
    await userEvent.click(screen.getByRole('button', { name: 'Trang quản trị' }))
    expect(admin.chooseSite).toHaveBeenCalledWith('admin')
    await userEvent.click(screen.getByRole('button', { name: 'bad' }))
    expect(admin.chooseSite).toHaveBeenCalledTimes(1)
  })
})
