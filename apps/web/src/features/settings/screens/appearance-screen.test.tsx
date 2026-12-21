import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
})
