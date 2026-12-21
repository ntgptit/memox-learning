import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../tests/router'

const auth = vi.hoisted(() => ({ state: { status: 'signedIn' } as { status: string } }))
const admin = vi.hoisted(() => ({ site: 'ask' as string, access: 'granted' as string, save: vi.fn() }))
const toast = vi.hoisted(() => ({ add: vi.fn() }))

vi.mock('@/features/auth', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/features/auth')>()), useAuth: () => ({ state: auth.state }) }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/features/admin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/admin')>()
  return { ...actual, useDefaultSite: () => ({ site: admin.site, save: admin.save }), useAdminAccess: () => admin.access }
})

const { HomeRedirect } = await import('./home-redirect')

describe('HomeRedirect (SCR-S-ROOT-REDIRECT)', () => {
  beforeEach(() => {
    auth.state = { status: 'signedIn' }
    admin.site = 'ask'
    admin.access = 'granted'
    admin.save.mockReset().mockResolvedValue(undefined)
    toast.add.mockReset()
  })

  it('ST-S-ROOT-REDIRECT-LOADING: a status line while the session or the roles load', async () => {
    auth.state = { status: 'loading' }
    await renderWithRouter(<HomeRedirect />)
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải…')
  })

  it('ST-S-ROOT-REDIRECT-ADMIN-ASK: an admin without a remembered site is asked; the choice is remembered and opened', async () => {
    const user = userEvent.setup()
    const { router } = await renderWithRouter(<HomeRedirect />)
    await user.click(await screen.findByRole('checkbox', { name: 'Ghi nhớ lựa chọn này' }))
    await user.click(screen.getByRole('button', { name: 'Trang quản trị' }))
    expect(admin.save).toHaveBeenCalledWith('admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
  })

  it('ST-S-ROOT-REDIRECT-SAVE-FAILED: remembering fails, the toast says so and the site still opens', async () => {
    admin.save.mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    const { router } = await renderWithRouter(<HomeRedirect />)
    await user.click(await screen.findByRole('checkbox', { name: 'Ghi nhớ lựa chọn này' }))
    await user.click(screen.getByRole('button', { name: 'Trang học' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không lưu được lựa chọn', type: 'error' })))
    await waitFor(() => expect(router.state.location.pathname).toBe('/study'))
  })

  it('does not remember a choice made without the tick', async () => {
    const user = userEvent.setup()
    await renderWithRouter(<HomeRedirect />)
    await user.click(await screen.findByRole('button', { name: 'Trang học' }))
    expect(admin.save).not.toHaveBeenCalled()
  })
})
