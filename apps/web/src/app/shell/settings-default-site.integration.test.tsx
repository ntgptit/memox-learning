import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { SettingsGroupPage } from './settings-group-page'

const auth = vi.hoisted(() => ({ setUserData: vi.fn(async () => Promise.reject(new Error('offline'))) }))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => vi.fn(),
}))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'me', user_metadata: { default_site: 'client' }, app_metadata: { role: 'admin' } } } }, service: auth }),
  usePermission: (permission: string) => permission === 'dashboard.view',
  useMyPermissions: () => ({ status: 'ready', permissions: ['dashboard.view'], fresh: true }),
}))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast.add, close: vi.fn() }) }))
vi.mock('./sign-out-row', () => ({ SignOutRow: () => null }))
vi.mock('@/features/settings/screens/settings-group-screen', () => ({
  SettingsGroupScreen: ({ defaultSite }: { defaultSite: { value: string; onChange: (value: string) => void } | null }) =>
    defaultSite === null ? null : (
      <button type="button" onClick={() => defaultSite.onChange('admin')}>
        {`site: ${defaultSite.value}`}
      </button>
    ),
}))

describe('SettingsGroupPage, saving the landing site (ACT-C-SETTINGS-ACCOUNT-DEFAULT-SITE)', () => {
  it('reads the remembered site, saves the new one to the account and says when the save is refused', async () => {
    renderWithIntl(<SettingsGroupPage group="account" />)
    await userEvent.click(screen.getByRole('button', { name: 'site: client' }))
    expect(auth.setUserData).toHaveBeenCalledWith({ default_site: 'admin' })
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không lưu được lựa chọn', type: 'error' })))
    expect(screen.getByRole('button', { name: 'site: client' })).toBeInTheDocument()
  })
})
