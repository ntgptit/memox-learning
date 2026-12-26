import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ComponentProps } from 'react'

import { AuthContext } from '@/features/auth'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { renderWithIntl } from '../../../../tests/render'

import { AppearanceScreen } from './appearance-screen'
import type { SettingsData } from './use-settings-data'

const reveal = vi.hoisted(() => ({ calls: [] as { origin: unknown }[] }))
vi.mock('@/shared/lib/view-transition', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/view-transition')>()),
  withThemeReveal: (update: () => void, origin: unknown) => {
    reveal.calls.push({ origin })
    update()
  },
}))
vi.mock('@/features/study', () => ({ useDueTotal: () => 0 }))

afterEach(() => {
  reveal.calls = []
  useAppearanceStore.getState().setTheme('light')
  useAppearanceStore.getState().setLocale('vi')
})

describe('AppearanceScreen theme (ACT-C-SETTINGS-APPEARANCE-THEME)', () => {
  it('changes the theme inside the reveal, from the pressed mode, and saves it', async () => {
    const save = vi.fn()
    useAppearanceStore.getState().setTheme('light')
    renderWithIntl(<AppearanceScreen data={{ save } as unknown as SettingsData} />)
    const dark = screen.getByRole('button', { name: 'Tối' })
    dark.getBoundingClientRect = () => ({ left: 0, top: 0, width: 40, height: 20, right: 40, bottom: 20, x: 0, y: 0, toJSON: () => ({}) })
    await userEvent.click(dark)
    expect(reveal.calls).toEqual([{ origin: { x: 20, y: 10 } }])
    expect(useAppearanceStore.getState().theme).toBe('dark')
    expect(save).toHaveBeenCalledWith('appearance.theme', 'dark', expect.any(Function))
  })

  it('syncs user_metadata.locale when the signed-in user switches UI language', async () => {
    const save = vi.fn()
    const setUserData = vi.fn().mockResolvedValue(undefined)
    const authValue = { state: { status: 'signedOut' }, service: { setUserData } } as unknown as ComponentProps<typeof AuthContext>['value']
    renderWithIntl(
      <AuthContext value={authValue}>
        <AppearanceScreen data={{ save } as unknown as SettingsData} />
      </AuthContext>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: '한국어' }))
    expect(useAppearanceStore.getState().locale).toBe('ko')
    expect(save).toHaveBeenCalledWith('ui.locale', 'ko', expect.any(Function))
    expect(setUserData).toHaveBeenCalledWith({ locale: 'ko' })
  })
})
